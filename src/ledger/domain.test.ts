import type { DrawDefinition, Result } from "../api/types";
import {
  byCounter, dayMarker, deleteOn, isExpired, isLocked, lockAt, outcome, parseEntry, periodRange, prizesFor, readTicketQr, toCsv, totals,
  type LedgerEntry
} from "./domain";
import { LedgerStore } from "./store";

const result = {
  draw_id: "nl-dear-8pm:2026-12-14",
  verification: "verified",
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67Z 12345"] },
    { id: "consolation", label: "Consolation", ordered: false, entries: ["12345"] },
    { id: "second", label: "2nd prize", ordered: false, entries: ["54321", "11111"] },
    { id: "third", label: "3rd prize", ordered: false, entries: ["4512"] },
    { id: "fourth", label: "4th prize", ordered: false, entries: ["7788"] },
    { id: "fifth", label: "5th prize", ordered: false, entries: ["0002", "4512"] }
  ]
} as unknown as Result;

const defs = [
  { id: "nl-dear-1pm", time_zone: "Asia/Kolkata", schedule: { local_time: "13:00" } },
  { id: "nl-dear-8pm", time_zone: "Asia/Kolkata", schedule: { local_time: "20:00" } }
] as unknown as DrawDefinition[];

const entry = (over: Partial<LedgerEntry> = {}): LedgerEntry => ({
  id: "a", date: "2026-12-14", drawDef: "nl-dear-8pm", series: "67Z", number: "99999", count: 10, price: 7, counter: "Lucky Stall",
  addedAt: "2026-12-14T10:00:00Z", ...over
});

describe("prize rules", () => {
  it("1st prize: one ticket of the set wins 1st, the rest consolation", () => {
    const r = outcome(entry({ number: "12345", count: 10 }), result);
    expect(r.wins.map((w) => [w.tierId, w.tickets, w.amount])).toEqual([["first", 1, 10_000_000], ["consolation", 9, 9_000]]);
    expect(r.won).toBe(10_009_000);
    expect(r.net).toBe(10_009_000 - 70);
  });
  it("a single 1st-prize ticket gets only the 1st prize", () => {
    expect(prizesFor({ series: "67Z", number: "12345", count: 1 }, result).map((w) => w.tierId)).toEqual(["first"]);
  });
  it("1st-prize number in another series: consolation for every ticket", () => {
    const w = prizesFor({ series: "11A", number: "12345", count: 5 }, result);
    expect(w).toEqual([expect.objectContaining({ tierId: "consolation", tickets: 5, amount: 5_000 })]);
  });
  it("2nd prize needs the full 5 digits and is multiplied by the count", () => {
    expect(prizesFor({ series: "1A", number: "54321", count: 4 }, result)[0]).toMatchObject({ tierId: "second", amount: 40_000 });
    expect(prizesFor({ series: "1A", number: "64321", count: 4 }, result)).toEqual([]);
  });
  it("3rd–5th prizes match the last 4 digits; the highest tier wins once", () => {
    expect(prizesFor({ series: "1A", number: "94512", count: 3 }, result)).toEqual([expect.objectContaining({ tierId: "third", amount: 1_500 })]);
    expect(prizesFor({ series: "1A", number: "07788", count: 2 }, result)[0]).toMatchObject({ tierId: "fourth", amount: 500 });
    expect(prizesFor({ series: "1A", number: "50002", count: 10 }, result)[0]).toMatchObject({ tierId: "fifth", amount: 1_200 });
  });
  it("no result yet: waiting, cost counted as spent", () => {
    const r = outcome(entry(), undefined);
    expect(r.status).toBe("waiting");
    expect(r.net).toBe(-70);
  });
  it("a loss is count × price", () => {
    expect(outcome(entry(), result)).toMatchObject({ status: "lost", cost: 70, net: -70 });
  });
});

describe("totals and breakdowns", () => {
  const rows = [outcome(entry({ id: "1", number: "94512", count: 2 }), result), outcome(entry({ id: "2", counter: "Star", count: 5 }), result)];
  it("totals spent, won, net and winning tickets", () => {
    expect(totals(rows)).toMatchObject({ tickets: 7, spent: 49, won: 1000, net: 951, winningTickets: 2 });
  });
  it("splits by shop", () => {
    expect(byCounter(rows).map((c) => [c.counter, c.net])).toEqual([["Star", -35], ["Lucky Stall", 986]]);
  });
  it("calendar shows profit or loss, nothing for an empty day", () => {
    expect(dayMarker(rows)).toBe("profit");
    expect(dayMarker([rows[1] as (typeof rows)[number]])).toBe("loss");
    expect(dayMarker([])).toBeNull();
  });
  it("periods", () => {
    expect(periodRange("week", "2026-12-17")).toEqual(["2026-12-14", "2026-12-20"]);
    expect(periodRange("month", "2026-02-10")).toEqual(["2026-02-01", "2026-02-28"]);
  });
});

describe("lock and expiry", () => {
  it("locks 48 hours after the draw time", () => {
    const at = lockAt(entry(), defs);
    expect(new Date(at).toISOString()).toBe("2026-12-16T14:30:00.000Z");
    expect(isLocked(entry(), defs, at - 1)).toBe(false);
    expect(isLocked(entry(), defs, at)).toBe(true);
  });
  it("deletes 45 days after the draw", () => {
    expect(deleteOn(entry())).toBe("2027-01-28");
    expect(isExpired(entry(), "2027-01-27")).toBe(false);
    expect(isExpired(entry(), "2027-01-28")).toBe(true);
  });
});

describe("form and QR", () => {
  const base = { date: "2026-12-14", drawDef: "nl-dear-8pm", series: "67z", number: "12345", count: "3", price: "7", counter: " Star " };
  it("validates and normalises", () => {
    expect(parseEntry(base)).toMatchObject({ series: "67Z", number: "12345", count: 3, price: 7, counter: "Star" });
    expect(parseEntry({ ...base, number: "1234" })).toMatch(/5 digits/);
    expect(parseEntry({ ...base, series: "7Z" })).toMatch(/Series/);
    expect(parseEntry({ ...base, count: "0" })).toMatch(/Number of tickets/);
  });
  it("reads ticket details from QR text it recognises", () => {
    expect(readTicketQr("DEAR 67Z 12345 DT:14/12/2026 8PM", defs)).toEqual({ series: "67Z", number: "12345", date: "2026-12-14", drawDef: "nl-dear-8pm" });
    expect(readTicketQr("series=58-B;no=04512;date=2026-12-19;time=13:00", defs)).toMatchObject({ series: "58B", number: "04512", date: "2026-12-19", drawDef: "nl-dear-1pm" });
    expect(readTicketQr("https://example.com/x", defs)).toEqual({});
  });
  it("reads the Nagaland Dear ticket QR", () => {
    expect(readTicketQr("NL DR SPARK 1PM 58 091226 TKT NO: 97A 76294", defs)).toEqual({ series: "97A", number: "76294", date: "2026-12-09", drawDef: "nl-dear-1pm" });
    expect(readTicketQr("NL DR SPARK 8PM 12 311226 TKT NO: 05K 00123", defs)).toEqual({ series: "05K", number: "00123", date: "2026-12-31", drawDef: "nl-dear-8pm" });
  });
  it("CSV neutralises formulas and adds a total row", () => {
    const csv = toCsv([outcome(entry({ counter: "=HYPERLINK(1)" }), result)], (id) => id);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toMatch(/^Date,Draw,Series,Number/);
    expect(lines[1]).toContain("'=HYPERLINK(1)");
    expect(lines.at(-1)).toMatch(/^Total,/);
  });
});

describe("ledger store", () => {
  it("purges old entries, ignores bad data and drops the old format", () => {
    const m = new Map<string, string>([
      ["dd.ledger.v1", "[]"],
      ["dd.ledger.v2", JSON.stringify([entry({ id: "old", date: "2026-10-01" }), entry({ id: "new" }), { junk: true }])]
    ]);
    const s = new LedgerStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) });
    expect(m.has("dd.ledger.v1")).toBe(false);
    expect(s.getEntries().map((e) => e.id)).toEqual(["old", "new"]);
    expect(s.purge("2026-12-19")).toBe(1);
    s.update("new", { dispute: { reason: "not-counted", note: "", at: "x" } });
    expect(s.getEntries()[0]?.dispute?.reason).toBe("not-counted");
  });
});
