import { describe, expect, it, vi } from "vitest";
import { createFilesClient } from "./files";
import type { DrawDetail, Result } from "./types";

const DEFS = ["nl-dear-1pm", "sk-dear-6pm", "nl-dear-8pm"];
const day = (i: number) => new Date(Date.UTC(2026, 11, 24 - i)).toISOString().slice(0, 10);

function detail(def: string, date: string, published = true): DrawDetail {
  const id = `${def}:${date}`;
  const result = { draw_id: id, definition_id: def, draw_date: date } as Result;
  return { draw: { draw_id: id, definition_id: def, draw_date: date, scheduled_at: null, state: published ? "published" : "pending" }, result: published ? result : null };
}

/** 60 days of three draws; today's 8 PM is still pending. The feed holds 2026-12-20 onward. */
const all = Array.from({ length: 60 }, (_, i) => DEFS.map((d) => detail(d, day(i), !(i === 0 && d === "nl-dear-8pm")))).flat();
const results = all.flatMap((d) => (d.result ? [d.result] : []));
const newestFirst = (a: Result, b: Result) => (`${a.draw_date}|${a.draw_id}` < `${b.draw_date}|${b.draw_id}` ? 1 : -1);

function server(over: Record<string, unknown> = {}) {
  const from = "2026-12-20";
  const state = { feed: { schema: 1, checked_at: "2026-12-24T14:00:00.000Z", from, definitions: DEFS.map((id) => ({ id })), latest: results.slice(0, 3),
    draws: all.filter((d) => d.draw.draw_date >= from), months: [{ month: "2026-12", v: "a" }, { month: "2026-11", v: "b" }, { month: "2026-10", v: "c" }], ...over } as Record<string, unknown> };
  const f = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input));
    const month = /^\/v1\/months\/(.+)\.json$/.exec(url.pathname)?.[1];
    const body = month ? { schema: 1, month, draws: all.filter((d) => d.draw.draw_date.startsWith(month)) } : url.pathname === "/v1/feed.json" ? state.feed : null;
    return body ? new Response(JSON.stringify(body)) : new Response("missing", { status: 404 });
  });
  let now = Date.parse("2026-12-24T14:01:00Z");
  return { f, state, api: createFilesClient("https://results.example/", f, () => now), wait: (ms: number) => { now += ms; }, urls: () => f.mock.calls.map((c) => String(c[0]).replace("https://results.example", "")) };
}

describe("results files client", () => {
  it("keeps months between visits, fetches only changed ones, and survives a broken copy", async () => {
    const kept = new Map<string, string>();
    const store = { get: async (k: string) => kept.get(k) ?? null, put: async (k: string, b: string) => void kept.set(k, b) };
    const s = server();
    const visit = async () => {
      s.f.mockClear();
      const { data } = await createFilesClient("https://results.example", s.f, () => Date.parse("2026-12-24T14:01:00Z"), store).listResults({ limit: 1000 });
      expect(data.map((r) => r.draw_id)).toEqual([...results].sort(newestFirst).map((r) => r.draw_id));
      return s.urls().slice(1);
    };
    expect(await visit()).toHaveLength(3);
    expect(await visit()).toEqual([]);
    (s.state.feed as { months: unknown }).months = [{ month: "2026-12", v: "z" }, { month: "2026-11", v: "b" }, { month: "2026-10", v: "c" }];
    kept.set("/v1/months/2026-10.json?v=c", "{cut off");
    expect(await visit()).toEqual(["/v1/months/2026-12.json?v=z", "/v1/months/2026-10.json?v=c"]);
  });

  it("answers everything Home needs from one download", async () => {
    const s = server();
    const [defs, latest, today, health, ticker] = await Promise.all([s.api.listDrawDefinitions(), s.api.getLatestResults(), s.api.getDraw("nl-dear-8pm:2026-12-24"), s.api.getHealth(), s.api.listResults({ limit: 12 })]);
    expect(defs.data).toHaveLength(3);
    expect(latest.data).toHaveLength(3);
    expect(today).toMatchObject({ draw: { state: "pending" }, result: null });
    expect(health.status).toBe("ok");
    expect(ticker.data).toHaveLength(12);
    expect(s.urls()).toEqual(["/v1/feed.json"]);
  });

  it("walks the whole archive in order, with no draw missing or repeated", async () => {
    const s = server();
    const seen: Result[] = [];
    let cursor: string | undefined;
    do {
      const p = await s.api.listResults({ limit: 7, ...(cursor ? { cursor } : {}) });
      seen.push(...p.data);
      cursor = p.page.next_cursor ?? undefined;
    } while (cursor);
    expect(seen.map((r) => r.draw_id)).toEqual([...results].sort(newestFirst).map((r) => r.draw_id));
  });

  it.each([
    [{ from: "2026-12-01", to: "2026-12-24" }],
    [{ from: "2026-12-11", to: "2026-12-24", definition: "sk-dear-6pm" }],
    [{ from: "2026-11-01", to: "2026-11-30" }],
    [{ from: "2026-11-28", to: "2026-12-02", definition: "nl-dear-1pm" }],
    [{ from: "2026-12-22", to: "2026-12-22" }],
    [{ from: "2020-01-01", to: "2020-01-31" }]
  ])("filters like the API: %o", async (q: { from: string; to: string; definition?: string }) => {
    const p = await server().api.listResults({ ...q, limit: 100 });
    expect(p.data.map((r) => r.draw_id)).toEqual(results.filter((r) => r.draw_date >= q.from && r.draw_date <= q.to && (!q.definition || r.definition_id === q.definition)).sort(newestFirst).map((r) => r.draw_id));
    expect(p.page.next_cursor).toBeNull();
  });

  it("downloads only the month asked for, once, and again when it changes", async () => {
    const s = server();
    await s.api.getDraw("nl-dear-1pm:2026-11-05");
    await s.api.listResults({ from: "2026-11-01", to: "2026-11-30", limit: 100 });
    expect(s.urls()).toEqual(["/v1/feed.json", "/v1/months/2026-11.json?v=b"]);
    s.state.feed = { ...s.state.feed, months: [{ month: "2026-11", v: "b2" }] };
    s.wait(30_000);
    await s.api.getDraw("nl-dear-1pm:2026-11-05");
    expect(s.urls().slice(2)).toEqual(["/v1/feed.json", "/v1/months/2026-11.json?v=b2"]);
  });

  it("shows a new result on the next look", async () => {
    const s = server();
    await s.api.getDraw("nl-dear-8pm:2026-12-24");
    s.state.feed = { ...s.state.feed, draws: [detail("nl-dear-8pm", "2026-12-24")] };
    s.wait(30_000);
    expect((await s.api.getDraw("nl-dear-8pm:2026-12-24")).draw.state).toBe("published");
  });

  it("says a draw is unknown only when the files say so", async () => {
    await expect(server().api.getDraw("nl-dear-1pm:2026-12-25")).rejects.toMatchObject({ kind: "not_found" });
    await expect(server().api.getDraw("nl-dear-1pm:2019-01-01")).rejects.toMatchObject({ kind: "not_found" });
    await expect(server().api.listResults({ definition: "nope" })).rejects.toMatchObject({ kind: "not_found" });
    // Listed but missing: a fault, never "no result".
    const gone = createFilesClient("https://results.example", async (u) => (String(u).includes("feed") ? new Response(JSON.stringify(server().state.feed)) : new Response("", { status: 404 })));
    await expect(gone.getDraw("nl-dear-1pm:2026-11-05")).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("fails closed on a lost connection or a file it does not understand, then recovers", async () => {
    const s = server();
    s.f.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(s.api.getLatestResults()).rejects.toMatchObject({ kind: "unavailable" });
    expect((await s.api.getLatestResults()).data).toHaveLength(3);
    await expect(server({ schema: 2 }).api.getLatestResults()).rejects.toMatchObject({ kind: "internal" });
  });

  it("reports the service down once the publisher has been silent for 20 minutes", async () => {
    const s = server();
    s.wait(20 * 60_000);
    expect((await s.api.getHealth()).status).toBe("unavailable");
  });

  it("lets one screen leave without cancelling the others", async () => {
    const s = server();
    const leaving = new AbortController();
    const [a, b] = [s.api.getLatestResults({}, leaving.signal), s.api.getLatestResults()];
    leaving.abort();
    await expect(a).rejects.toMatchObject({ name: "AbortError" });
    expect((await b).data).toHaveLength(3);
    expect(s.f).toHaveBeenCalledTimes(1);
  });
});
