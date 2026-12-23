import { describe, expect, it } from "vitest";
import type { Result } from "../api/types";
import { balances, bundleOutcome, bundlesCsv, changedAfterDraw, parseBundle, shopTotals, unsoldLoss, type Bundle, type CreditEntry } from "./domain";
import { ShopLedgerStore } from "./store";

const result = (tiers: [string, string[]][], verification = "verified"): Result =>
  ({ draw_id: "nl-dear-1pm:2026-12-19", definition_id: "nl-dear-1pm", draw_date: "2026-12-19", verification, tiers: tiers.map(([id, entries]) => ({ id, label: id, entries })) }) as unknown as Result;

const bundle = (over: Partial<Bundle> = {}): Bundle => ({
  id: "b1", date: "2026-12-19", slot: "1pm", series: "78G", perNumber: 5, from: 54650, to: 54659,
  buyPrice: 6, sellPrice: 7, supplier: "Agency", paid: "now", unsold: {}, addedAt: "2026-12-18T00:00:00Z", ...over
});

describe("shop ledger: bundles", () => {
  it("reads a bundle form, with receipt-style short last numbers", () => {
    const b = parseBundle({ date: "2026-12-19", slot: "1pm", series: "78g", perNumber: "5", from: "54650", to: "699", buyPrice: "6", sellPrice: "7", supplier: "Agency", paid: "now" });
    expect(b).toMatchObject({ series: "78G", from: 54650, to: 54699, perNumber: 5 });
    expect(parseBundle({ date: "2026-12-19", slot: "1pm", series: "78G", perNumber: "5", from: "54650", to: "54600", buyPrice: "6", sellPrice: "7", supplier: "A", paid: "now" })).toMatch(/below/);
    expect(parseBundle({ date: "2026-12-19", slot: "1pm", series: "78G", perNumber: "5", from: "54650", to: "", buyPrice: "", sellPrice: "7", supplier: "A", paid: "now" })).toMatch(/buying price/);
  });

  it("counts sold and unsold, cost, sales and profit while waiting", () => {
    const o = bundleOutcome(bundle({ unsold: { "54650": 5, "54651": 2 } }), undefined);
    expect(o).toMatchObject({ tickets: 50, unsold: 7, sold: 43, cost: 300, sales: 301, profit: 1, status: "waiting" });
  });

  it("splits a win between sold and unsold tickets; unsold prizes count for the shop", () => {
    const r = result([["first", ["11Q 99999"]], ["third", ["4653"]]]);
    const o = bundleOutcome(bundle({ unsold: { "54653": 2 } }), r);
    expect(o.wins).toEqual([expect.objectContaining({ number: "54653", tierId: "third", sold: 3, unsold: 2, each: 500 })]);
    expect(o.unsoldPrizes).toBe(1000);
    expect(o.soldPrizes).toBe(1500);
    expect(o.profit).toBe(o.sales - o.cost + 1000 + 5 * 50); // and ₹50 seller prize on each of the five
  });

  it("asks about the series when the 1st-prize number is in stock", () => {
    const r = result([["first", ["78H 54655"]]]);
    const ask = bundleOutcome(bundle(), r);
    expect(ask.firstToConfirm).toEqual({ number: "54655", series: "78H" });
    expect(ask.wins[0]).toMatchObject({ tierId: "consolation", sold: 5 });
    const held = bundleOutcome(bundle({ first: { held: true, unsold: true }, unsold: { "54655": 1 } }), r);
    expect(held.firstToConfirm).toBeNull();
    expect(held.wins.map((w) => [w.tierId, w.sold, w.unsold])).toEqual([["first", 0, 1], ["consolation", 4, 0]]);
  });

  it("flags unsold changes made after the draw", () => {
    const at = () => Date.parse("2026-12-19T07:30:00Z");
    expect(changedAfterDraw({ date: "2026-12-19", slot: "1pm", unsoldAt: "2026-12-19T07:00:00Z" }, at)).toBe(false);
    expect(changedAfterDraw({ date: "2026-12-19", slot: "1pm", unsoldAt: "2026-12-19T09:00:00Z" }, at)).toBe(true);
  });

  it("totals and CSV", () => {
    const rows = [bundleOutcome(bundle(), undefined), bundleOutcome(bundle({ id: "b2", unsold: { "54650": 5 } }), undefined)];
    expect(shopTotals(rows)).toMatchObject({ bundles: 2, tickets: 100, unsold: 5, cost: 600 });
    expect(bundlesCsv(rows).split("\n")).toHaveLength(3);
  });
});

describe("shop ledger: credit", () => {
  const e = (over: Partial<CreditEntry>): CreditEntry => ({ id: Math.random().toString(), kind: "customer", party: "Asha", date: "2026-12-19", type: "given", amount: 100, addedAt: "x", ...over });
  it("balances customers and suppliers, counting stock bought on credit", () => {
    const list = balances([e({}), e({ party: "asha ", type: "paid", amount: 40 }), e({ kind: "supplier", party: "Agency", type: "paid", amount: 100 })], [bundle({ paid: "credit" })]);
    expect(list.find((p) => p.kind === "customer")).toMatchObject({ given: 100, paid: 40, balance: 60 });
    expect(list.find((p) => p.kind === "supplier")).toMatchObject({ given: 300, paid: 100, balance: 200 });
  });
});

describe("shop ledger: storage", () => {
  it("keeps valid data, drops broken rows and purges after 90 days", () => {
    const m = new Map<string, string>();
    const storage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    m.set("dd.shop.ledger.v1", JSON.stringify({ bundles: [bundle(), { id: "bad" }], credit: [{ nope: 1 }] }));
    const s = new ShopLedgerStore(storage);
    expect(s.get().bundles).toHaveLength(1);
    expect(s.get().credit).toHaveLength(0);
    expect(s.purge("2027-03-19")).toBe(1);
    expect(m.has("dd.shop.ledger.v1")).toBe(false);
  });
});

describe("shop ledger: returned vs kept unsold", () => {
  it("refunds returned tickets; kept-unsold ones are a loss", () => {
    // 50 tickets at ₹6, sell ₹7. Number 54650: 2 returned, 1 kept unsold.
    const o = bundleOutcome(bundle({ returned: { "54650": 2 }, unsold: { "54650": 1 } }), undefined);
    expect(o).toMatchObject({ tickets: 50, returned: 2, unsold: 1, sold: 47, cost: 300, refund: 12, sales: 329 });
    expect(o.profit).toBe(329 - 300 + 12); // the kept-unsold ticket's ₹6 is lost
    expect(unsoldLoss([o])).toBe(6);
  });

  it("gives prizes on kept-unsold tickets to the shop and on returned ones to the agency", () => {
    const r = result([["third", ["4653"]]]);
    const o = bundleOutcome(bundle({ returned: { "54653": 2 }, unsold: { "54653": 1 } }), r);
    expect(o.wins).toEqual([expect.objectContaining({ number: "54653", sold: 2, unsold: 1, returned: 2, each: 500 })]);
    expect(o.unsoldPrizes).toBe(500);
    expect(o.soldPrizes).toBe(1000);
  });

  it("handles a held 1st-prize series that was returned", () => {
    const r = result([["first", ["78G 54650"]]]);
    const o = bundleOutcome(bundle({ returned: { "54650": 1 }, first: { held: true, unsold: false, returned: true } }), r);
    expect(o.wins.find((w) => w.tierId === "first")).toMatchObject({ returned: 1, sold: 0, unsold: 0 });
    expect(o.wins.find((w) => w.tierId === "consolation")).toMatchObject({ sold: 4, unsold: 0, returned: 0 });
    expect(o.unsoldPrizes).toBe(0);
  });

  it("uses a custom refund price, and puts refunds against the agency balance", () => {
    expect(bundleOutcome(bundle({ returned: { "54650": 5 }, refundPrice: 5.5 }), undefined).refund).toBe(27.5);
    const credit = bundle({ id: "c", paid: "credit", returned: { "54650": 5 } }); // cost 300, refund 30
    const paidNow = bundle({ id: "p", supplier: "Agency B", returned: { "54651": 5 } }); // paid, refund 30 due
    const got = bundle({ id: "g", supplier: "Agency C", returned: { "54651": 5 }, refundReceived: true });
    const bal = balances([], [credit, paidNow, got]);
    expect(bal.find((p) => p.party === "Agency")).toMatchObject({ given: 300, refunds: 30, balance: 270 });
    expect(bal.find((p) => p.party === "Agency B")).toMatchObject({ refunds: 30, balance: -30 });
    expect(bal.find((p) => p.party === "Agency C")).toBeUndefined();
  });

  it("totals and CSV include returns and refunds", () => {
    const rows = [bundleOutcome(bundle({ returned: { "54650": 2 }, unsold: { "54651": 1 } }), undefined)];
    expect(shopTotals(rows)).toMatchObject({ returned: 2, unsold: 1, refund: 12 });
    const [head, line] = bundlesCsv(rows).split("\n");
    expect(head).toContain("Returned,Kept unsold,Sold");
    expect(line).toContain(",2,1,47,");
  });

  it("keeps returns through storage and rejects broken return counts", () => {
    localStorage.clear();
    localStorage.setItem("dd.shop.ledger.v1", JSON.stringify({ bundles: [bundle({ returned: { "54650": 2 } }), bundle({ id: "bad", returned: { "54650": -1 } })], credit: [] }));
    const s = new ShopLedgerStore();
    expect(s.get().bundles.map((b) => b.id)).toEqual(["b1"]);
    expect(s.get().bundles[0]?.returned).toEqual({ "54650": 2 });
  });
});

describe("shop ledger: kept-unsold winners", () => {
  it("adds prize minus ticket price for a winning kept-unsold ticket; non-winners are a loss", () => {
    // 54653 wins 3rd prize (₹500). 2 kept unsold there; 3 kept unsold on 54650, which doesn't win.
    const r = result([["third", ["4653"]]]);
    const o = bundleOutcome(bundle({ unsold: { "54653": 2, "54650": 3 } }), r);
    expect(o).toMatchObject({ unsoldWinners: 2, unsoldWinNet: 1000 - 2 * 6, unsoldLosers: 3, unsoldLoss: 18 });
    // Profit is consistent: sales on sold tickets − their cost + winners' net − losers' cost.
    const soldCost = o.sold * 6;
    expect(o.profit).toBe(o.sales - soldCost + o.unsoldWinNet - o.unsoldLoss + 5 * 50);
    expect(unsoldLoss([o])).toBe(18);
    expect(shopTotals([o])).toMatchObject({ unsoldWinners: 2, unsoldWinNet: 988, unsoldLosers: 3, unsoldLoss: 18 });
  });
});
