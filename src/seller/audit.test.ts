import { beforeAll, describe, expect, it } from "vitest";
import { createMockClient } from "../api/mock/mockClient";
import type { Result } from "../api/types";
import { drawInstant } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { balances, bundleOutcome, carryForward, drawIdOfBundle, pad5, partyHistory, profitPath, shopTotals, type Bundle } from "./domain";
import { ledgerFeed } from "./feed";
import { demoMonth, type DemoMonth } from "./sample";
import { buyers, salePrices } from "./sales";

/**
 * Audits a month of the demo shop. The book below is written a second time in
 * the plainest way, one ticket at a time and in paise, without using the ledger's own
 * formulas, and the two must agree to the paisa.
 */
const NOW = Date.parse("2026-12-23T08:00:00Z");
const PRIZE: Record<string, number> = { first: 10_000_000, consolation: 1_000, second: 10_000, third: 500, fourth: 250, fifth: 120 };
const paise = (r: number) => Math.round(r * 100);

function prizeFor(num: string, r: Result): number {
  const has = (tier: string, value: string) => !!r.tiers.find((t) => t.id === tier)?.entries.some((e) => e.split(" ").pop()?.endsWith(value));
  if (has("first", num)) return PRIZE.consolation ?? 0; // the demo seller has not said they hold the winning series
  if (has("second", num)) return PRIZE.second ?? 0;
  for (const t of ["third", "fourth", "fifth"]) if (has(t, num.slice(1))) return PRIZE[t] ?? 0;
  return 0;
}

function ticketByTicket(bundles: Bundle[], batches: StockBatch[], results: Map<string, Result>) {
  const t = { tickets: 0, sold: 0, returned: 0, kept: 0, spent: 0, taken: 0, back: 0, mine: 0, buyers: 0 };
  for (const b of bundles) {
    const r = results.get(drawIdOfBundle(b));
    const desk = batches.find((x) => x.id === b.deskId);
    for (let n = b.from; n <= b.to; n++) {
      const num = pad5(n);
      const prize = r ? prizeFor(num, r) : 0;
      for (let ticket = 0; ticket < b.perNumber; ticket++) {
        t.tickets++;
        t.spent += b.buyPrice * 100;
        if (ticket < (b.returned?.[num] ?? 0)) { t.returned++; t.back += b.buyPrice * 100; }
        else if (ticket < (b.returned?.[num] ?? 0) + (b.unsold[num] ?? 0)) { t.kept++; t.mine += prize * 100; }
        else { t.sold++; t.taken += (desk?.sales?.find((s) => s.n === n)?.price ?? b.sellPrice) * 100; t.buyers += prize * 100; }
      }
    }
  }
  return t;
}

describe("a month in the demo shop", () => {
  let results: Map<string, Result>;
  let demo: DemoMonth;
  beforeAll(async () => {
    const api = createMockClient({ latencyMs: 0, now: () => new Date(NOW) });
    const { data } = await api.listResults({ from: "2026-11-20", to: "2026-12-23", limit: 100 });
    results = new Map(data.map((r) => [r.draw_id, r]));
    demo = demoMonth(data, NOW);
  });
  const outcomes = () => {
    const prices = salePrices(demo.batches, demo.bundles);
    return demo.bundles.map((b) => bundleOutcome(b, results.get(drawIdOfBundle(b)), prices.get(b.id)));
  };

  it("covers every case the ledger has a rule for", () => {
    const rows = outcomes();
    const t = shopTotals(rows);
    expect(demo.bundles.length).toBeGreaterThan(80);
    for (const n of [t.sold, t.returned, t.unsold, t.unsoldWinners, t.unsoldLosers, t.winningSold]) expect(n).toBeGreaterThan(0);
    expect(rows.some((r) => r.wins.some((w) => w.returned > 0))).toBe(true);
    expect(rows.filter((r) => r.firstToConfirm)).toHaveLength(1);
    expect(rows.some((r) => r.status === "waiting" && drawInstant(r.bundle.date, r.bundle.slot) < NOW)).toBe(true);
    expect(rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) > NOW)).toHaveLength(1);
  });

  it("agrees with a book kept one ticket at a time", () => {
    const t = shopTotals(outcomes());
    const book = ticketByTicket(demo.bundles, demo.batches, results);
    expect([t.tickets, t.sold, t.returned, t.unsold]).toEqual([book.tickets, book.sold, book.returned, book.kept]);
    expect(t.sold + t.returned + t.unsold).toBe(t.tickets);
    expect(paise(t.cost)).toBe(Math.round(book.spent));
    expect(paise(t.sales)).toBe(Math.round(book.taken));
    expect(paise(t.refund)).toBe(Math.round(book.back));
    expect(paise(t.unsoldPrizes)).toBe(Math.round(book.mine));
    expect(paise(t.soldPrizes)).toBe(Math.round(book.buyers));
    expect(paise(t.profit)).toBe(Math.round(book.taken - book.spent + book.back + book.mine));
    // The owner's rule said the other way round: winners kept count as prize minus ticket price, the rest are lost.
    const soldCost = outcomes().reduce((s, r) => s + r.sold * r.bundle.buyPrice, 0);
    expect(paise(t.sales - soldCost + t.unsoldWinNet - t.unsoldLoss)).toBe(paise(t.profit));
  });

  it("lists buyers whose tickets and money add up to the sales", () => {
    const t = shopTotals(outcomes());
    const list = buyers(demo.batches, "2026-11-01", "2026-12-31", demo.bundles);
    const drawn = demo.bundles.filter((b) => drawInstant(b.date, b.slot) <= NOW).map((b) => b.id);
    const past = shopTotals(outcomes().filter((r) => drawn.includes(r.bundle.id)));
    expect(list.reduce((s, b) => s + b.tickets, 0)).toBe(past.sold);
    expect(paise(list.reduce((s, b) => s + b.amount, 0))).toBe(paise(past.sales));
    expect(t.sold).toBeGreaterThan(past.sold); // stock for the next draw is not a sale yet
  });

  it("shows a history that adds up to every balance", () => {
    const all = balances(demo.credit, demo.bundles);
    expect(all.length).toBeGreaterThan(3);
    for (const p of all) expect(paise(partyHistory(p, demo.credit, demo.bundles).reduce((s, l) => s + l.amount, 0))).toBe(paise(p.balance));
  });

  it("does not lose or change a debt when old bundles are deleted", () => {
    const before = balances(demo.credit, demo.bundles);
    const cut = "2026-12-10";
    const credit = carryForward(demo.bundles.filter((b) => b.date < cut), demo.credit, "x");
    const twice = carryForward(demo.bundles.filter((b) => b.date >= cut && b.date < "2026-12-15"), credit, "x");
    const after = balances(twice, demo.bundles.filter((b) => b.date >= "2026-12-15"));
    for (const p of before) expect(paise(after.find((x) => x.party === p.party && x.kind === p.kind)?.balance ?? 0)).toBe(paise(p.balance));
    expect(twice.filter((e) => e.id.startsWith("carried-") && e.party === "Sample: Agency One")).toHaveLength(2);
  });

  it("draws a profit line that ends on the profit", () => {
    const rows = outcomes().filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= NOW);
    const days = [...new Set(rows.map((r) => r.bundle.date))].sort();
    const path = profitPath(rows, days, (d) => d);
    expect(path).toHaveLength(days.length);
    expect(path.at(-1)?.total).toBe(shopTotals(rows).profit);
    const oneDay = rows.filter((r) => r.bundle.date === days[3]);
    const draws = profitPath(oneDay, [days[3] ?? ""], (d) => d);
    expect(draws.map((p) => p.label)).toEqual(["1 PM", "6 PM", "8 PM"]);
    expect(draws.at(-1)?.total).toBe(shopTotals(oneDay).profit);
  });

  it("feeds the newest events first and never one from the future", () => {
    const items = ledgerFeed(outcomes(), demo.bundles, demo.batches, demo.credit, NOW, 500);
    expect(items.every((x, i) => x.at <= NOW && (i === 0 || (items[i - 1]?.at ?? 0) >= x.at))).toBe(true);
    expect(new Set(items.map((x) => x.id)).size).toBe(items.length);
    expect(new Set(items.map((x) => x.kind)).size).toBeGreaterThanOrEqual(7);
  });
});
