import type { Result } from "../api/types";
import { byCounter, deleteOn, isExpired, outcome, parseEntry, periodRange, ticketNumbers, toCsv, totals, type LedgerEntry } from "./domain";
import { LedgerStore } from "./store";

const result = {
  draw_id: "nl-dear-8pm:2026-12-14",
  verification: "verified",
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67Z 12345"] },
    { id: "consolation", label: "Consolation", ordered: false, entries: ["12345"] },
    { id: "second", label: "2nd prize", ordered: false, entries: ["54321"] },
    { id: "fifth", label: "5th prize", ordered: false, entries: ["0002"] }
  ]
} as unknown as Result;

const entry = (over: Partial<LedgerEntry> = {}): LedgerEntry => ({
  id: "a", date: "2026-12-14", drawDef: "nl-dear-8pm", series: "67Z", from: "12345", count: 1, price: 6, counter: "Shop A", addedAt: "2026-12-14T10:00:00Z", ...over
});

describe("ledger domain", () => {
  it("expands consecutive tickets keeping leading zeros, and stops at the last number", () => {
    expect(ticketNumbers({ from: "00098", count: 4 })).toEqual(["00098", "00099", "00100", "00101"]);
    expect(ticketNumbers({ from: "99998", count: 5 })).toEqual(["99998", "99999"]);
  });

  it("counts each winning ticket once, at its highest prize", () => {
    const o = outcome(entry(), result, { first: 100000, consolation: 500 });
    expect(o.status).toBe("won");
    expect(o.wins).toEqual([{ ticket: "67Z 12345", tierId: "first", tierLabel: "1st prize", amount: 100000 }]);
    expect(o.won).toBe(100000);
  });

  it("does not give the 1st prize to a different series, but still finds lower tiers", () => {
    const o = outcome(entry({ series: "11A" }), result, { first: 100000, consolation: 500 });
    expect(o.wins.map((w) => w.tierId)).toEqual(["consolation"]);
  });

  it("matches lower tiers on the last digits across a range", () => {
    const o = outcome(entry({ series: "", from: "50000", count: 3 }), result, {});
    expect(o.wins).toEqual([{ ticket: "50002", tierId: "fifth", tierLabel: "5th prize", amount: null }]);
    expect(o.unpriced).toBe(1);
    expect(o.cost).toBe(18);
  });

  it("waits without a result and never assumes prize amounts", () => {
    expect(outcome(entry(), undefined, {}).status).toBe("waiting");
    expect(outcome(entry(), result, {}).won).toBe(0);
  });

  it("totals spend, winnings and net, and groups by counter", () => {
    const rows = [outcome(entry(), result, { first: 1000 }), outcome(entry({ id: "b", from: "11111", count: 10, counter: "Shop B" }), result, { first: 1000 })];
    expect(totals(rows)).toMatchObject({ tickets: 11, spent: 66, won: 1000, net: 934, winningTickets: 1 });
    expect(byCounter(rows).map((c) => c.counter)).toEqual(["Shop B", "Shop A"]);
  });

  it("keeps entries for 45 days after the draw", () => {
    expect(deleteOn({ date: "2026-12-01" })).toBe("2027-01-15");
    expect(isExpired({ date: "2026-12-01" }, "2027-01-14")).toBe(false);
    expect(isExpired({ date: "2026-12-01" }, "2027-01-15")).toBe(true);
  });

  it("works out day, Monday-to-Sunday week and month ranges", () => {
    expect(periodRange("day", "2026-12-16")).toEqual(["2026-12-16", "2026-12-16"]);
    expect(periodRange("week", "2026-12-16")).toEqual(["2026-12-14", "2026-12-20"]);
    expect(periodRange("month", "2026-02-10")).toEqual(["2026-02-01", "2026-02-28"]);
  });

  it("validates the add form", () => {
    const ok = { date: "2026-12-14", drawDef: "nl-dear-8pm", series: "67z", from: "12345", count: "2", price: "6", counter: "  Lucky   Centre " };
    expect(parseEntry(ok)).toMatchObject({ series: "67Z", count: 2, price: 6, counter: "Lucky Centre" });
    expect(parseEntry({ ...ok, from: "12" })).toMatch(/first ticket/);
    expect(parseEntry({ ...ok, price: "" })).toMatch(/price/);
    expect(parseEntry({ ...ok, series: "Z67" })).toMatch(/Series/);
    expect(parseEntry({ ...ok, from: "99999", count: "2" })).toMatch(/past the last/);
  });

  it("exports CSV with totals and neutralises formula-like text", () => {
    const csv = toCsv([outcome(entry({ counter: "=HYPERLINK(1)" }), result, { first: 1000 })], () => "Dear 8 PM");
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toMatch(/^Date,Draw,Series/);
    expect(lines[1]).toContain("'=HYPERLINK(1)");
    expect(lines.at(-1)).toMatch(/^Total,/);
  });
});

describe("ledger store", () => {
  it("purges entries 45 days after their draw and ignores bad stored data", () => {
    const m = new Map<string, string>([["dd.ledger.v1", JSON.stringify([entry({ id: "old", date: "2026-10-01" }), entry({ id: "new" }), { junk: true }])]]);
    const s = new LedgerStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) });
    expect(s.getEntries().map((e) => e.id)).toEqual(["old", "new"]);
    expect(s.purge("2026-12-19")).toBe(1);
    expect(s.getEntries().map((e) => e.id)).toEqual(["new"]);
  });
});
