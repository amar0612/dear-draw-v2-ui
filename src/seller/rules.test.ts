import { beforeEach, describe, expect, it } from "vitest";
import type { Result } from "../api/types";
import type { StockBatch } from "../premium/receipt";
import { premiumStore, resetPremiumStore } from "../premium/store";
import { prizeKey, prizeLines, soldLines } from "./book";
import { creditItems, remindLater } from "./credits";
import { balances, bundleOutcome, type Bundle } from "./domain";
import { draftOf, isLocked, type Op } from "./edits";
import { shopLedgerStore } from "./store";
import { creditTotals } from "./stream";

const ist = (s: string) => Date.parse(`${s}+05:30`);
const DAY = "2026-12-22";
const bundle = (p: Partial<Bundle> = {}): Bundle => ({ id: "desk-d1", deskId: "d1", date: DAY, slot: "1pm", series: "78G", perNumber: 10, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "now", unsold: {}, addedAt: "2026-12-22T03:00:00.000Z", ...p });
const batch: StockBatch = { id: "d1", slot: "1pm", code: "", perNumber: 10, drawDate: DAY, series: "78G", from: 54650, to: 54654, qty: 50, sold: [54650, 54651, 54652, 54653, 54654], settled: true, sales: [54650, 54651].map((n) => ({ n, who: "Asha", at: 1, price: 8, credit: "c1" })) };
const result = { draw_id: "x", verification: "verified", tiers: [["first", ["78G 54652"]], ["third", ["4650"]]].map(([id, entries]) => ({ id, label: id, entries })) } as unknown as Result;
const book = () => shopLedgerStore().get();
const b = () => book().bundles[0] as Bundle;
const run = (op: Op) => draftOf(op)?.apply();
const lines = (r: Result = result) => prizeLines([bundleOutcome(b(), r)], soldLines(book().bundles, premiumStore().get().seller.batches, book().credit, ist("2026-12-22T20:00")));

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [batch] } }));
  shopLedgerStore().replaceSample("", { bundles: [bundle()], credit: [{ id: "c1", kind: "customer", party: "Asha", type: "given", date: DAY, amount: 160, settled: 100, note: "x", addedAt: "x" }], history: [], requests: [] });
});

describe("when a day locks", () => {
  const counts: Op = { kind: "counts", bundle: "desk-d1", set: [] };
  it("keeps tickets open until midnight in India, and prizes until the month ends", () => {
    expect(isLocked(counts, ist("2026-12-22T23:59:30"))).toBe(false);
    expect(isLocked(counts, ist("2026-12-23T00:00:00"))).toBe(true);
    const cash: Op = { kind: "cash", bundle: "desk-d1", key: "k", tickets: 1 };
    expect(isLocked(cash, ist("2026-12-31T23:59:00"))).toBe(false);
    expect(isLocked(cash, ist("2027-01-01T00:00:00"))).toBe(true);
  });
  it("lets a debt be paid at any time, and a settled one be put right only the same day", () => {
    const now = Date.now();
    expect(isLocked({ kind: "pay", credit: "c1", amount: 160 }, now)).toBe(false);
    run({ kind: "pay", credit: "c1", amount: 160 });
    expect(isLocked({ kind: "pay", credit: "c1", amount: 0 }, now)).toBe(false);
    expect(isLocked({ kind: "pay", credit: "c1", amount: 0 }, now + 2 * 86400_000)).toBe(true);
  });
});

describe("sold tickets that were not", () => {
  it("takes them off the sale, the desk and the customer's credit", () => {
    run({ kind: "counts", bundle: "desk-d1", set: [{ num: "54650", kept: 10, returned: 0 }] });
    expect(b().unsold).toEqual({ "54650": 10 });
    // One number of two is left: ₹80, and no more than that can count as paid.
    expect(book().credit).toMatchObject([{ amount: 80, settled: 80 }]);
    expect(premiumStore().get().seller.batches[0]).toMatchObject({ sold: [54651, 54652, 54653, 54654], sales: [{ n: 54651 }] });
    run({ kind: "counts", bundle: "desk-d1", set: [{ num: "54651", kept: 0, returned: 10 }] });
    expect(book().credit).toEqual([]);
    expect(b().returned).toEqual({ "54651": 10 });
    expect(book().history.map((e) => e.field)).toContain("Asha, on credit");
  });
  it("counts part of a number, and puts it back", () => {
    run({ kind: "counts", bundle: "desk-d1", set: [{ num: "54650", kept: 3, returned: 0 }] });
    expect(book().credit[0]?.amount).toBe(136);
    run({ kind: "counts", bundle: "desk-d1", set: [{ num: "54650", kept: 0, returned: 0 }] });
    expect(book().credit[0]?.amount).toBe(160);
    expect(b().unsold).toEqual({});
  });
  it("gives one number of a credit sale to someone else as a sale of its own", () => {
    run({ kind: "sale", bundle: "desk-d1", nums: [54651], who: "Ravi", price: 7, credit: true });
    expect(book().credit.map((e) => [e.party, e.amount, e.settled])).toEqual([["Ravi", 70, 0], ["Asha", 80, 80]]);
  });
});

describe("prize money the agency owes", () => {
  const third = () => lines().find((p) => p.tierId === "third");
  it("is the seller prize alone, until the customer is paid by the shop", () => {
    expect(third()).toMatchObject({ tickets: 10, buyerPrize: 5000, seller: 500, claim: 500, due: 500, total: 500 });
    const key = prizeKey(third() as Parameters<typeof prizeKey>[0]);
    run({ kind: "cash", bundle: "desk-d1", key, tickets: 4 });
    // Money passed on to a customer comes back from the agency; it is not earnings.
    expect(third()).toMatchObject({ cash: 2000, claim: 2500, due: 2500, total: 500 });
    run({ kind: "collect", items: [{ bundle: "desk-d1", key }], yes: true });
    expect(third()).toMatchObject({ due: 0, collected: true });
    // The customer brings the rest later: only that is still to come.
    run({ kind: "cash", bundle: "desk-d1", key, tickets: 10 });
    expect(third()).toMatchObject({ claim: 5500, due: 3000, collected: false });
  });
  it("cuts tax from a 1st prize the shop kept, and never has the shop pay one out", () => {
    run({ kind: "counts", bundle: "desk-d1", set: [{ num: "54652", kept: 10, returned: 0 }] });
    run({ kind: "first", bundle: "desk-d1", first: { held: true, unsold: true } });
    const line = lines().find((p) => p.tierId === "first");
    expect(line).toMatchObject({ part: "kept", tickets: 1, prize: 7_000_000, seller: 500_000, total: 7_500_000, cashed: 0 });
    expect(bundleOutcome(b(), result).unsoldPrizes).toBe(7_000_000 + 9 * 1000);
  });
});

describe("credit reminders", () => {
  it("come after seven days, wait a week when put off, and stop when paid", () => {
    const item = (at: string) => creditItems(book(), ist(at)).find((x) => x.id === "c1");
    expect(item("2026-12-28T23:00")).toMatchObject({ late: false, due: 60, remindOn: "2026-12-29" });
    expect(item("2026-12-29T00:30")?.late).toBe(true);
    remindLater({ id: "c1", credit: book().credit[0] as never }, ist("2026-12-29T09:00"));
    expect(item("2027-01-04T09:00")?.late).toBe(false);
    expect(item("2027-01-05T09:00")?.late).toBe(true);
    run({ kind: "pay", credit: "c1", amount: 160 });
    expect(item("2027-01-05T09:00")).toMatchObject({ late: false, due: 0 });
  });
  it("lists stock on credit less its returns, and refunds due on stock paid in cash", () => {
    shopLedgerStore().addBundles([bundle({ id: "x2", deskId: "d2", from: 60000, to: 60004, paid: "credit", returned: { "60000": 10 } }), bundle({ id: "x3", deskId: "d3", from: 70000, to: 70004, supplier: "Agency Two", returned: { "70000": 10 } })]);
    const items = creditItems(book(), ist("2026-12-23T09:00"));
    expect(items.find((x) => x.id === "x2")).toMatchObject({ kind: "supplier", amount: 240, due: 240 });
    expect(items.find((x) => x.id === "x3")).toMatchObject({ kind: "refund", due: 60 });
    const owed = balances(book().credit, book().bundles).find((x) => x.party === "Agency One");
    expect(owed?.balance).toBe(240);
  });
});

describe("the owner's prize chart", () => {
  const TIERS = { first: ["78G 54650"], second: ["54651"], third: ["4652"], fourth: ["4653"], fifth: ["4654"] };
  const r = { draw_id: "x", verification: "verified", tiers: Object.entries(TIERS).map(([id, entries]) => ({ id, label: id, entries })) } as unknown as Result;
  const wins = (first?: Bundle["first"]) => bundleOutcome(bundle({ perNumber: 2, to: 54659, ...(first ? { first } : {}) }), r);
  it("pays each rank its customer and seller prize, for one ticket", () => {
    const lines = prizeLines([wins({ held: true, unsold: false })], []);
    expect(Object.fromEntries(lines.map((p) => [p.tierId, [p.number, p.buyerPrize / p.tickets, p.seller / p.tickets]]))).toEqual({
      first: ["54650", 10_000_000, 500_000], consolation: ["54650", 1_000, 500], second: ["54651", 10_000, 500],
      third: ["54652", 500, 50], fourth: ["54653", 250, 20], fifth: ["54654", 120, 10]
    });
  });
  it("needs the exact serial and series for the 1st prize, all five digits for the 2nd, and four for the rest", () => {
    expect(wins({ held: false, unsold: false }).wins.filter((w) => w.number === "54650").map((w) => [w.tierId, w.sold])).toEqual([["consolation", 2]]);
    const other = bundleOutcome(bundle({ from: 14650, to: 14654 }), r).wins.map((w) => [w.number, w.tierId]);
    expect(other).toEqual([["14652", "third"], ["14653", "fourth"], ["14654", "fifth"]]);
  });
});

describe("credit on every page", () => {
  it("shares one credit between its lines, so a total never counts it twice", () => {
    run({ kind: "winner", bundle: "desk-d1", num: "54650", who: "Bimal" });
    const mine = soldLines(book().bundles, premiumStore().get().seller.batches, book().credit, ist("2026-12-22T20:00")).filter((l) => l.credit);
    expect(mine).toHaveLength(2);
    expect(mine.map((l) => l.due)).toEqual([30, 30]);
    expect(creditTotals(book(), ist("2026-12-22T20:00")).customers).toBe(60);
  });
  it("asks the agency for what was paid before tickets were returned", () => {
    const now = ist("2026-12-23T09:00");
    shopLedgerStore().replaceSample("", { bundles: [bundle({ paid: "credit", paidSoFar: 300, returned: { "54654": 10 } })], credit: [], history: [], requests: [] });
    const back = creditItems(book(), now).find((x) => x.kind === "refund");
    expect(back).toMatchObject({ due: 60, back: 240 });
    expect(creditTotals(book(), now)).toMatchObject({ agencies: 0, refunds: 60 });
    const op: Op = { kind: "pay", bundle: "desk-d1", amount: back?.back ?? 0 };
    expect(isLocked(op, now)).toBe(false);
    run(op);
    expect(creditTotals(book(), now)).toMatchObject({ agencies: 0, refunds: 0 });
  });
});
