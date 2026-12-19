/**
 * The synthetic API mirrors the backend registry and covers every contract
 * state, without inventing schedules, draws or real sources.
 */
import { handleMockRequest, MOCK_MARKER, MOCK_TODAY } from "../../mocks";
import { mockDraws } from "../../mocks/dataset";
import { DEFINITIONS, MOCK_SOURCES } from "../../mocks/registry";
import type { components } from "../../contracts/generated/schema";

type Result = components["schemas"]["Result"];
type Page = components["schemas"]["ResultPage"];

const get = (path: string) => handleMockRequest(path);

describe("registry mirror", () => {
  it("6 PM stays paused with no schedule, and has no draws or results at all", () => {
    const six = DEFINITIONS.find((d) => d.id === "nl-dear-6pm");
    expect(six).toMatchObject({ status: "paused", schedule: null });
    expect(mockDraws().some((d) => d.draw.definition_id === "nl-dear-6pm")).toBe(false);
    expect(get("/v1/results/latest?definition=nl-dear-6pm").body).toEqual({ data: [] });
    expect(get("/v1/draws/nl-dear-6pm:2026-12-01").status).toBe(404);
  });

  it("1 PM and 8 PM have exactly the backend's registered schedules", () => {
    const sched = Object.fromEntries(DEFINITIONS.map((d) => [d.id, d.schedule]));
    expect(sched["nl-dear-1pm"]).toEqual({ local_time: "13:00", days_of_week: [0, 1, 2, 3, 4, 5, 6], effective_from: "2026-11-13" });
    expect(sched["nl-dear-8pm"]).toEqual({ local_time: "20:00", days_of_week: [0, 1, 2, 3, 4, 5, 6], effective_from: "2026-11-13" });
    expect(DEFINITIONS.map((d) => d.id).sort()).toEqual(["nl-dear-1pm", "nl-dear-6pm", "nl-dear-8pm"]);
  });

  it("no draw exists before the schedule was established or after mock today", () => {
    for (const { draw } of mockDraws()) {
      expect(draw.draw_date >= "2026-11-13" && draw.draw_date <= MOCK_TODAY).toBe(true);
    }
  });

  it("draw times are the registered local times in Asia/Kolkata", () => {
    for (const { draw } of mockDraws()) {
      const expected = draw.definition_id === "nl-dear-1pm" ? "07:30:00Z" : "14:30:00Z";
      expect(draw.scheduled_at).toBe(`${draw.draw_date}T${expected}`);
    }
  });

  it("names only fictional sources", () => {
    const ids = new Set<string>(Object.values(MOCK_SOURCES).map((s) => s.id));
    for (const { result } of mockDraws()) {
      for (const s of result?.provenance.sources ?? []) {
        expect(ids.has(s.id)).toBe(true);
        expect(s.name).toMatch(/^Mock .*\(synthetic\)$/);
      }
    }
  });

  it("is deterministic", () => {
    expect(JSON.stringify(get("/v1/results?limit=100").body)).toBe(JSON.stringify(get("/v1/results?limit=100").body));
  });

  it("marks every response, including errors", () => {
    for (const p of ["/v1/health", "/v1/results", "/v1/draws/BAD", "/v1/nowhere"]) expect(get(p).marker).toBe(MOCK_MARKER);
  });
});

describe("coverage of contract states", () => {
  it("has every draw state", () => {
    const states = new Set(mockDraws().map((d) => d.draw.state));
    expect([...states].sort()).toEqual(["cancelled", "missing", "pending", "published", "under_review", "withheld"]);
  });

  it("has both verification values, every level, corrections and a downgraded multi-source result", () => {
    const results = mockDraws().flatMap((d) => (d.result ? [d.result] : []));
    expect(new Set(results.map((r) => r.verification))).toEqual(new Set(["verified", "provisional"]));
    expect(new Set(results.map((r) => r.provenance.verification_level))).toEqual(
      new Set(["single_source", "multi_source", "manual_verified", "official_document"])
    );
    expect(results.some((r) => r.provenance.version > 1 && r.provenance.established_by === "operator")).toBe(true);
    expect(results.some((r) => r.verification === "provisional" && r.provenance.verification_level === "multi_source"
      && r.provenance.basis_observation_count > r.provenance.sources.length)).toBe(true);
  });

  it("carries numbers only for published draws", () => {
    for (const { draw, result } of mockDraws()) expect(result !== null).toBe(draw.state === "published");
    for (const id of ["nl-dear-8pm:2026-12-13", "nl-dear-1pm:2026-12-12", "nl-dear-8pm:2026-12-14"]) {
      expect((get(`/v1/draws/${id}`).body as { result: unknown }).result).toBeNull();
    }
  });

  it("verification is consistent with the stored level, as the backend enforces", () => {
    for (const { result } of mockDraws()) {
      if (!result) continue;
      const level = result.provenance.verification_level;
      if (result.verification === "verified") expect(["multi_source", "manual_verified", "official_document"]).toContain(level);
      else expect(["single_source", "multi_source"]).toContain(level);
    }
  });

  it("tiers follow the nl-dear-standard format", () => {
    for (const { result } of mockDraws()) {
      if (!result) continue;
      const t = Object.fromEntries(result.tiers.map((x) => [x.id, x.entries]));
      expect(t.first?.[0]).toMatch(/^[0-9]{2}[A-Z] [0-9]{5}$/);
      expect(t.consolation).toEqual([t.first?.[0]?.slice(4)]);
      expect(t.second).toHaveLength(10);
      expect([t.third, t.fourth, t.fifth].map((x) => x?.length)).toEqual([10, 10, 100]);
      const lastFour = [...(t.third ?? []), ...(t.fourth ?? []), ...(t.fifth ?? [])];
      expect(new Set(lastFour).size).toBe(lastFour.length);
    }
  });
});

describe("history and latest", () => {
  it("walks every published result exactly once, newest first, keeping the filters", () => {
    const seen: Result[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const q = `/v1/results?definition=nl-dear-1pm&limit=7${cursor ? `&cursor=${cursor}` : ""}`;
      const body = get(q).body as Page;
      seen.push(...body.data);
      cursor = body.page.next_cursor;
      pages++;
    } while (cursor !== null && pages < 50);
    const expected = mockDraws().filter((d) => d.result && d.draw.definition_id === "nl-dear-1pm");
    expect(seen.map((r) => r.draw_id)).toEqual(expected.map((d) => d.draw.draw_id));
    expect(new Set(seen.map((r) => r.draw_id)).size).toBe(seen.length);
  });

  it("applies inclusive date ranges and rejects from after to", () => {
    const body = get("/v1/results?from=2026-12-01&to=2026-12-02&limit=100").body as Page;
    expect(body.data.map((r) => r.draw_id)).toEqual(["nl-dear-8pm:2026-12-02", "nl-dear-1pm:2026-12-02", "nl-dear-8pm:2026-12-01", "nl-dear-1pm:2026-12-01"]);
    expect(get("/v1/results?from=2026-12-02&to=2026-12-01").status).toBe(400);
  });

  it("latest gives one result per definition, newest first, skipping unpublished draws", () => {
    const body = get("/v1/results/latest").body as { data: Result[] };
    expect(body.data.map((r) => r.draw_id)).toEqual(["nl-dear-1pm:2026-12-14", "nl-dear-8pm:2026-12-12"]);
  });

  it.each([
    ["/v1/results?limit=101", 400], ["/v1/results?limit=1.5", 400], ["/v1/results?limit=5&limit=6", 400],
    ["/v1/results?cursor=bm9wZQ", 400], ["/v1/draws/nl-dear-1pm:2026-02-30", 400], ["/v1/draws/nl-dear-1pm:2026-11-12", 404],
    ["/v1/results?definition=nl-dear-9pm", 404], ["/v1/health?x=1", 400]
  ])("%s → %i", (path, status) => {
    expect(get(path).status).toBe(status);
  });

  it("scenarios: empty, unavailable, error", () => {
    expect((handleMockRequest("/v1/results", "empty").body as Page).data).toEqual([]);
    expect(handleMockRequest("/v1/draws/nl-dear-1pm:2026-12-10", "empty").status).toBe(404);
    expect(handleMockRequest("/v1/health", "unavailable")).toMatchObject({ status: 503, body: { status: "unavailable" } });
    expect(handleMockRequest("/v1/results", "unavailable").status).toBe(503);
    expect(handleMockRequest("/v1/results", "error").status).toBe(500);
  });
});
