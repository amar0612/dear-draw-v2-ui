import { describe, expect, it } from "vitest";
import { DRAW_STATES, type Result } from "../types";
import { expectSchema } from "../../test/contract";
import { NOW } from "../../test/fixtures";
import { buildMockDraws } from "./dataset";
import { createMockClient } from "./mockClient";

const api = createMockClient({ latencyMs: 0, now: () => NOW });

describe("mock dataset", () => {
  const draws = buildMockDraws(NOW);

  it("covers every public draw state", () => {
    const states = new Set(draws.map((d) => d.draw.state));
    for (const s of DRAW_STATES) expect(states).toContain(s);
  });

  it("carries a result only for published draws", () => {
    for (const d of draws) expect(d.result !== null).toBe(d.draw.state === "published");
  });

  it("includes both verifications, a downgraded multi-source result and versions above 1", () => {
    const results = draws.flatMap((d) => (d.result ? [d.result] : []));
    expect(results.some((r) => r.verification === "provisional")).toBe(true);
    expect(results.some((r) => r.verification === "verified")).toBe(true);
    expect(results.some((r) => r.verification === "provisional" && r.provenance.verification_level === "multi_source")).toBe(true);
    expect(results.some((r) => r.provenance.version > 1 && r.provenance.established_by === "operator")).toBe(true);
  });

  it("labels its sources as synthetic", () => {
    for (const d of draws) for (const s of d.result?.provenance.sources ?? []) expect(s.name).toMatch(/synthetic/i);
  });

  it("is deterministic", () => {
    expect(buildMockDraws(NOW)).toEqual(draws);
  });
});

describe("mock client conforms to the contract", () => {
  it("validates every response against the OpenAPI schemas", async () => {
    expectSchema("Health", await api.getHealth());
    expectSchema("DrawDefinitionList", await api.listDrawDefinitions());
    expectSchema("ResultList", await api.getLatestResults());
    expectSchema("ResultPage", await api.listResults({ limit: 5 }));
    for (const d of buildMockDraws(NOW).slice(0, 15)) expectSchema("DrawDetail", await api.getDraw(d.draw.draw_id));
  });

  it("returns the latest published result per definition", async () => {
    const { data } = await api.getLatestResults();
    expect(data.map((r) => r.definition_id).sort()).toEqual(["nl-dear-1pm", "nl-dear-8pm", "sk-dear-6pm"]);
  });

  it("walks every published result once with opaque cursors, newest first", async () => {
    const seen: Result[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const page = await api.listResults({ definition: "nl-dear-8pm", limit: 7, ...(cursor ? { cursor } : {}) });
      seen.push(...page.data);
      cursor = page.page.next_cursor ?? undefined;
      pages++;
    } while (cursor && pages < 50);
    const expected = buildMockDraws(NOW).filter((d) => d.result && d.draw.definition_id === "nl-dear-8pm");
    expect(seen.map((r) => r.draw_id)).toEqual(expected.map((d) => d.draw.draw_id));
    expect(new Set(seen.map((r) => r.draw_id)).size).toBe(seen.length);
  });

  it("applies the date range inclusively", async () => {
    const { data } = await api.listResults({ from: "2026-12-01", to: "2026-12-03", limit: 100 });
    expect(data.length).toBeGreaterThan(0);
    for (const r of data) expect(r.draw_date >= "2026-12-01" && r.draw_date <= "2026-12-03").toBe(true);
  });

  it.each([
    [{ from: "2026-12-05", to: "2026-12-01" }, "invalid_parameter"],
    [{ from: "2026-02-30" }, "invalid_parameter"],
    [{ limit: 0 }, "invalid_parameter"],
    [{ cursor: "not!valid" }, "invalid_parameter"],
    [{ cursor: "abc" }, "invalid_parameter"],
    [{ definition: "nl-dear-9pm" }, "not_found"]
  ] as const)("rejects %o with %s", async (q, kind) => {
    await expect(api.listResults(q)).rejects.toMatchObject({ kind });
  });

  it("reports unknown and malformed draws", async () => {
    await expect(api.getDraw("nl-dear-1pm:2030-01-01")).rejects.toMatchObject({ kind: "not_found", status: 404 });
    await expect(api.getDraw("bad")).rejects.toMatchObject({ kind: "invalid_parameter", status: 400 });
  });

  it("simulates an unavailable service", async () => {
    const down = createMockClient({ scenario: "unavailable", latencyMs: 0 });
    await expect(down.getHealth()).resolves.toMatchObject({ status: "unavailable" });
    await expect(down.getLatestResults()).rejects.toMatchObject({ kind: "unavailable", status: 503 });
  });

  it("serves no results in the empty scenario", async () => {
    const empty = createMockClient({ scenario: "empty", latencyMs: 0 });
    expect((await empty.listResults()).data).toEqual([]);
    expect((await empty.getLatestResults()).data).toEqual([]);
  });
});
