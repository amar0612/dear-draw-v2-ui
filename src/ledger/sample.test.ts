import { createMockClient } from "../api/mock/mockClient";
import type { Result } from "../api/types";
import { byCounter, drawIdOf, outcome, totals, type LedgerEntry } from "./domain";
import { SAMPLE_SHOPS, sampleEntries } from "./sample";

/**
 * Runs a ledger over a full mock dataset (two weeks of synthetic results)
 * and checks every figure against a second, independent calculation written
 * straight from the owner's prize table.
 */
const PAY = { first: 10_000_000, consolation: 1_000, second: 10_000, third: 500, fourth: 250, fifth: 120 };

function reference(e: LedgerEntry, r: Result | undefined): { won: number; tiers: string[] } {
  if (!r) return { won: 0, tiers: [] };
  const list = (id: string) => r.tiers.find((t) => t.id === id)?.entries ?? [];
  const [fs, fn] = (list("first")[0] ?? " ").split(" ");
  if (e.number === fn) {
    if (e.series === fs) return { won: PAY.first + (e.count - 1) * PAY.consolation, tiers: e.count > 1 ? ["first", "consolation"] : ["first"] };
    return { won: e.count * PAY.consolation, tiers: ["consolation"] };
  }
  if (list("second").includes(e.number)) return { won: e.count * PAY.second, tiers: ["second"] };
  for (const t of ["third", "fourth", "fifth"] as const) if (list(t).includes(e.number.slice(-4))) return { won: e.count * PAY[t], tiers: [t] };
  return { won: 0, tiers: [] };
}

describe("ledger on the mock dataset", async () => {
  const now = new Date("2026-12-19T12:00:00Z");
  const api = createMockClient({ latencyMs: 0, now: () => now });
  const { data } = await api.listResults({ from: "2026-12-05", to: "2026-12-18", limit: 100 });
  const results = new Map(data.map((r) => [r.draw_id, r]));
  const entries = sampleEntries(data, { date: "2026-12-19", drawDef: "nl-dear-8pm" });
  const rows = entries.map((e) => outcome(e, results.get(drawIdOf(e))));

  it("has two weeks of draws and a varied set of tickets", () => {
    expect(data.length).toBeGreaterThanOrEqual(20);
    expect(entries.length).toBeGreaterThan(60);
    expect(new Set(entries.map((e) => e.counter))).toEqual(new Set(SAMPLE_SHOPS));
  });

  it("covers every outcome: each prize tier, no win and waiting", () => {
    const seen = new Set(rows.flatMap((r) => r.wins.map((w) => w.tierId)));
    expect([...seen].sort()).toEqual(["consolation", "fifth", "first", "fourth", "second", "third"]);
    expect(rows.some((r) => r.status === "lost")).toBe(true);
    expect(rows.filter((r) => r.status === "waiting")).toHaveLength(1);
  });

  it("matches the independent calculation for every ticket set", () => {
    for (const r of rows) {
      const ref = reference(r.entry, results.get(drawIdOf(r.entry)));
      expect({ id: r.entry.id, won: r.won, tiers: r.wins.map((w) => w.tierId) }).toEqual({ id: r.entry.id, won: ref.won, tiers: ref.tiers });
      expect(r.cost).toBe(r.entry.count * 7);
      expect(r.net).toBe(r.won - r.cost);
    }
  });

  it("adds up per day, per draw, per shop and overall", () => {
    const t = totals(rows);
    const spent = entries.reduce((s, e) => s + e.count * 7, 0);
    const won = entries.reduce((s, e) => s + reference(e, results.get(drawIdOf(e))).won, 0);
    expect(t).toMatchObject({ spent, won, net: won - spent, tickets: entries.reduce((s, e) => s + e.count, 0) });
    const days = [...new Set(entries.map((e) => e.date))];
    expect(days.reduce((s, d) => s + totals(rows.filter((r) => r.entry.date === d)).net, 0)).toBe(t.net);
    const draws = [...new Set(entries.map((e) => e.drawDef))];
    expect(draws.reduce((s, d) => s + totals(rows.filter((r) => r.entry.drawDef === d)).net, 0)).toBe(t.net);
    expect(byCounter(rows).reduce((s, c) => s + c.net, 0)).toBe(t.net);
  });
});
