// @vitest-environment node
import { describe, expect, it } from "vitest";
import { Counter, DAILY_PINGS, GONE_MS, type Totals } from "../src/counter";
import { handle, type Env } from "../src/handle";

const T0 = Date.parse("2026-12-25T06:00:00Z"), DAY = 86_400_000;

describe("counting", () => {
  it("counts a browser once a day and a page as viewing until it stops calling", () => {
    const c = new Counter(null, () => undefined);
    c.seen("a", true, T0);
    c.seen("a", true, T0 + 1000); // a repeated first call adds nothing
    expect(c.seen("b", false, T0 + 2000)).toMatchObject({ now: 2, visits: 1, today: 1, since: "2026-12-25" });
    expect(c.read(T0 + GONE_MS + 1500)).toMatchObject({ now: 1, visits: 1 });
    expect(c.seen("c", true, T0 + DAY)).toMatchObject({ now: 1, visits: 2, today: 1, since: "2026-12-25" });
  });
  it("starts a new day at midnight in India", () => {
    const c = new Counter(null, () => undefined);
    c.seen("a", true, Date.parse("2026-12-25T18:29:00Z"));
    expect(c.read(Date.parse("2026-12-25T18:31:00Z")).today).toBe(0);
  });
  it("saves totals only, and goes on from them after a restart", () => {
    let saved: Totals | null = null;
    new Counter(null, (t) => { saved = t; }).seen("secret-page-id", true, T0);
    expect(JSON.stringify(saved)).not.toContain("secret");
    expect(new Counter(saved, () => undefined).seen("b", true, T0 + 1).visits).toBe(2);
  });
  it("tells pages to stop once the day's share is used, and starts again the next day", () => {
    const c = new Counter({ visits: 9, since: "2026-12-01", day: "2026-12-25", today: 9, pings: DAILY_PINGS - 1 }, () => undefined);
    expect(c.seen("a", true, T0)).toMatchObject({ again: 0, visits: 10 });
    expect(c.seen("a", true, T0 + DAY).again).toBeGreaterThan(0);
  });
});

describe("requests", () => {
  const sites: string[] = [];
  const env = (allowed = true): Env => ({
    ALLOWED_ORIGINS: "https://a.example,https://b.example",
    LIMIT: { limit: async () => ({ success: allowed }) },
    VISITORS: { idFromName: (n) => { sites.push(n); return n; }, get: () => { const c = new Counter(null, () => undefined); return { seen: async (i, f) => c.seen(i, f, T0), read: async () => c.read(T0) }; } }
  });
  const ask = (method: string, body?: string, origin = "https://a.example", e = env()) => handle(new Request("https://x/v1/visitors", { method, body, headers: { Origin: origin } }), e);
  const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
  it("counts for allowed websites, each on its own", async () => {
    const r = await ask("POST", `${ID} first`);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("https://a.example");
    expect(await r.json()).toMatchObject({ now: 1, visits: 1 });
    await ask("GET", undefined, "https://b.example");
    expect(sites).toEqual(["https://a.example", "https://b.example"]);
  });
  it("refuses other websites, floods and nonsense", async () => {
    expect((await ask("POST", ID, "https://evil.example")).status).toBe(403);
    expect((await ask("POST", ID, undefined, env(false))).status).toBe(429);
    expect((await ask("POST", "hello")).status).toBe(400);
    expect((await ask("POST", "x".repeat(200))).status).toBe(413);
    expect((await ask("DELETE")).status).toBe(405);
  });
});
