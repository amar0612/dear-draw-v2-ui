import type { DrawDefinition, Result } from "../api/types";
import { lastPriceAt, matchSet, nextDraw, outcome, prizesFor, seriesLabel, seriesOf, toCsv, unclaimedWins, type LedgerEntry } from "./domain";
import { limitStatus, parseLimit, parseSettings, SettingsStore } from "./settings";
import { LedgerStore } from "./store";
import { winKey, winMessage } from "./winAlerts";

const result = {
  draw_id: "nl-dear-8pm:2026-12-14",
  verification: "verified",
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67B 12345"] },
    { id: "second", label: "2nd prize", ordered: false, entries: ["54321"] },
    { id: "third", label: "3rd prize", ordered: false, entries: ["4512"] }
  ]
} as unknown as Result;

const entry = (over: Partial<LedgerEntry> = {}): LedgerEntry => ({
  id: "a", date: "2026-12-14", drawDef: "nl-dear-8pm", series: "67A", number: "12345", count: 1, price: 7, counter: "Lucky Stall",
  addedAt: "2026-12-14T10:00:00Z", ...over
});

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("sets of tickets with the same number", () => {
  it("a scanned single ticket joins the set with the same draw, number, price and shop", () => {
    const set = entry();
    expect(matchSet([set], { ...set, series: "67B" })).toBe(set);
  });
  it("the same series and number twice is a duplicate", () => {
    expect(matchSet([entry({ serieses: ["67A", "67C"] })], { ...entry(), series: "67C" })).toBe("duplicate");
  });
  it("another shop, price or draw starts a new set", () => {
    const set = entry();
    expect(matchSet([set], { ...set, series: "67B", counter: "Other" })).toBeNull();
    expect(matchSet([set], { ...set, series: "67B", price: 6 })).toBeNull();
    expect(matchSet([set], { ...set, series: "67B", drawDef: "nl-dear-1pm" })).toBeNull();
  });
  it("1st prize goes to the set when any of its series matches; the rest are consolation", () => {
    const set = entry({ count: 3, serieses: ["67A", "67B", "67C"] });
    expect(prizesFor(set, result).map((w) => [w.tierId, w.tickets])).toEqual([["first", 1], ["consolation", 2]]);
    expect(prizesFor(entry({ count: 3 }), result).map((w) => [w.tierId, w.tickets])).toEqual([["consolation", 3]]);
  });
  it("labels the known series and keeps them in the CSV", () => {
    expect(seriesOf(entry())).toEqual(["67A"]);
    expect(seriesLabel(entry({ serieses: ["67A", "67B"] }))).toBe("67A, 67B");
    expect(seriesLabel(entry({ serieses: ["97A", "97B", "97C", "97D", "97E"] }))).toBe("97A – 97E (5)");
    expect(toCsv([outcome(entry({ count: 2, serieses: ["67A", "67B"] }), result)], (id) => id)).toContain("67A 67B");
  });
  it("the store keeps the series list and rejects a broken one", () => {
    const st = memory();
    st.setItem("dd.ledger.v2", JSON.stringify([entry({ serieses: ["67A", "67B"], count: 2 }), { ...entry({ id: "b" }), serieses: "67A" }]));
    expect(new LedgerStore(st).getEntries().map((e) => e.id)).toEqual(["a"]);
  });
});

describe("spending limits", () => {
  it("reads a typed limit; empty turns it off", () => {
    expect(parseLimit("")).toBeNull();
    expect(parseLimit("₹1,500")).toBe(1500);
    expect(typeof parseLimit("-5")).toBe("string");
    expect(typeof parseLimit("abc")).toBe("string");
  });
  it("works out what is left and when it is over", () => {
    expect(limitStatus(null, 100)).toBeNull();
    expect(limitStatus(500, 350)).toEqual({ limit: 500, spent: 350, left: 150, used: 0.7, over: false });
    expect(limitStatus(500, 600)).toMatchObject({ left: -100, used: 1, over: true });
  });
  it("ignores bad saved settings and keeps good ones", () => {
    expect(parseSettings("not json")).toEqual({ daily: null, monthly: null, winAlerts: false });
    expect(parseSettings(JSON.stringify({ daily: 300, monthly: -1, winAlerts: true }))).toEqual({ daily: 300, monthly: null, winAlerts: true });
    const s = new SettingsStore(memory());
    s.set({ daily: 200 });
    expect(s.get().daily).toBe(200);
  });
});

describe("win alerts", () => {
  it("announces each win once", () => {
    const s = new SettingsStore(memory());
    const r = outcome(entry({ number: "54321" }), result);
    expect(s.wasNotified(winKey(r))).toBe(false);
    s.markNotified([winKey(r)]);
    expect(s.wasNotified(winKey(r))).toBe(true);
  });
  it("says which ticket won and how much", () => {
    const r = outcome(entry({ number: "54321", count: 2 }), result);
    expect(winMessage(r, "Dear 8 PM")).toBe("67A 54321 won ₹20,000 in Dear 8 PM (2nd prize).");
  });
});

describe("collecting prizes, shop prices and the next draw", () => {
  const defs = [
    { id: "nl-dear-1pm", time_zone: "Asia/Kolkata", schedule: { local_time: "13:00" } },
    { id: "nl-dear-8pm", time_zone: "Asia/Kolkata", schedule: { local_time: "20:00" } }
  ] as unknown as DrawDefinition[];
  const drawAt = Date.parse("2026-12-14T14:30:00Z"); // 8 PM IST on 14 Dec

  it("reminds about a win not collected a day after the draw, until it is marked", () => {
    const won = outcome(entry({ number: "54321" }), result);
    expect(unclaimedWins([won], defs, drawAt + 23 * 3600e3)).toHaveLength(0);
    expect(unclaimedWins([won], defs, drawAt + 25 * 3600e3)).toHaveLength(1);
    const claimed = outcome(entry({ number: "54321", claimedAt: "2026-12-15T08:00:00Z" }), result);
    expect(unclaimedWins([claimed], defs, drawAt + 25 * 3600e3)).toHaveLength(0);
    expect(unclaimedWins([outcome(entry({ number: "99999" }), result)], defs, drawAt + 25 * 3600e3)).toHaveLength(0);
    expect(toCsv([claimed], (id) => id)).toContain("Yes, 2026-12-15");
  });
  it("remembers the last price paid at each shop", () => {
    const list = [
      entry({ id: "1", counter: "Rani Lottery", price: 6, addedAt: "2026-12-10T10:00:00Z" }),
      entry({ id: "2", counter: "Rani Lottery", price: 6.5, addedAt: "2026-12-12T10:00:00Z" }),
      entry({ id: "3", counter: "Other", price: 7, addedAt: "2026-12-13T10:00:00Z" })
    ];
    expect(lastPriceAt(list, " rani lottery ")).toBe(6.5);
    expect(lastPriceAt(list, "New shop")).toBeNull();
    expect(lastPriceAt(list, "")).toBeNull();
  });
  it("finds the next draw today, or tomorrow's first", () => {
    expect(nextDraw(defs, "2026-12-14", Date.parse("2026-12-14T05:00:00Z"))?.def.id).toBe("nl-dear-1pm");
    expect(nextDraw(defs, "2026-12-14", Date.parse("2026-12-14T10:00:00Z"))?.def.id).toBe("nl-dear-8pm");
    const late = nextDraw(defs, "2026-12-14", Date.parse("2026-12-14T16:00:00Z"));
    expect([late?.def.id, late?.date]).toEqual(["nl-dear-1pm", "2026-12-15"]);
  });
});
