import { round2 } from "../ledger/domain";
import { drawInstant } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { customers, plural, prizeLines, type SoldLine } from "./book";
import { creditItems, type CreditItem } from "./credits";
import { ledgerTwin, pad5, refundOf, returnedCount, shopTotals, soldOf, ticketsIn, unsoldCount, type BundleOutcome, type ShopTotals } from "./domain";
import { bundleLabel } from "./edits";
import type { ShopLedger } from "./store";

/**
 * The one stream every seller page reads from: Tickets, then Today, Prizes and
 * Credit, and the final sum in the Ledger. Each step adds its own part, and
 * only draws already held are counted.
 */
export interface Stream {
  draws: number;
  t: ShopTotals;
  /** The shop's own winning tickets that count for it: sold and kept, not returned. */
  winners: number;
  /** Prize money the shop earns: seller prizes, and the ticket prize on tickets it kept. */
  prizes: number;
  /** Still to come in, from each side, and still to go out. */
  customersOwe: number;
  refundsDue: number;
  prizesDue: number;
  youOwe: number;
  /** Profit, less what is still to come in, plus what is still to be paid. */
  inHand: number;
  /** Tickets for draws still to come. They join after their draw. */
  coming: number;
}

const sum = <T,>(xs: T[], f: (x: T) => number) => round2(xs.reduce((s, x) => s + f(x), 0));

export function streamOf(rows: BundleOutcome[], sold: SoldLine[], now: number): Stream {
  const held = rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now);
  const ids = new Set(held.map((r) => r.bundle.id));
  const lines = sold.filter((l) => ids.has(l.bundle.id));
  const t = shopTotals(held);
  const wins = prizeLines(held, lines);
  const left = held.map(({ bundle: b }) => (b.paid === "credit" ? round2(ticketsIn(b) * b.buyPrice - refundOf(b) - (b.paidSoFar ?? 0)) : b.refundReceived ? 0 : -refundOf(b)));
  const customersOwe = sum(lines, (l) => l.due);
  const refundsDue = sum(left, (x) => Math.max(0, -x));
  const youOwe = sum(left, (x) => Math.max(0, x));
  const prizesDue = sum(wins, (w) => w.due);
  return {
    draws: new Set(held.map((r) => `${r.bundle.date}|${r.bundle.slot}`)).size, t,
    winners: wins.reduce((s, w) => s + (w.part === "returned" ? 0 : w.tickets), 0), prizes: round2(t.unsoldPrizes + t.sellerSold + t.sellerKept),
    customersOwe, refundsDue, prizesDue, youOwe, inHand: round2(t.profit - customersOwe - refundsDue - prizesDue + youOwe),
    coming: rows.reduce((s, r) => s + (ids.has(r.bundle.id) ? 0 : r.tickets), 0)
  };
}

/** Money on credit over the whole book. Credit and the Ledger both show these. */
export function creditTotals(ledger: Pick<ShopLedger, "credit" | "bundles">, now: number) {
  const items = creditItems(ledger, now);
  const of = (kind: CreditItem["kind"], f: (x: CreditItem) => number) => sum(items.filter((x) => x.kind === kind), f);
  return {
    customers: of("customer", (x) => x.due), customersAll: of("customer", (x) => x.amount),
    agencies: of("supplier", (x) => x.due), agenciesAll: of("supplier", (x) => x.amount),
    refunds: of("refund", (x) => x.due)
  };
}

/** Adds the same money up by a second road and says where two pages disagree. Empty when all is well. */
export function disagreements(rows: BundleOutcome[], sold: SoldLine[], batches: StockBatch[], now: number): string[] {
  const out: string[] = [];
  const held = rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now);
  const linesOf = new Map<string, SoldLine[]>();
  for (const l of sold) linesOf.set(l.bundle.id, [...(linesOf.get(l.bundle.id) ?? []), l]);
  for (const r of held) {
    const b = r.bundle;
    const lines = linesOf.get(b.id) ?? [];
    if (returnedCount(b) + unsoldCount(b) + sum(lines, (l) => l.tickets) !== r.tickets) out.push(`${bundleLabel(b)}: sold, returned and kept don't add up to the tickets bought.`);
    else if (Math.abs(sum(customers(lines), (c) => c.amount) - r.sales) > 0.01) out.push(`${bundleLabel(b)}: what customers paid differs from the sales.`);
    if (Math.abs(sum(prizeLines([r], lines), (w) => w.total) - round2(r.unsoldPrizes + r.sellerSold + r.sellerKept)) > 0.01) out.push(`${bundleLabel(b)}: the prizes differ from the ledger.`);
  }
  const bundles = rows.map((r) => r.bundle);
  for (const x of batches) {
    const b = x.settled ? ledgerTwin(x, bundles) : undefined;
    // A bundle read from a receipt may hold sales that were never marked on Tickets.
    if (!b || b.deskId !== x.id) continue;
    const marked = new Set(x.sold);
    for (let n = b.from; n <= b.to; n++) if (marked.has(n) !== soldOf(b, pad5(n)) > 0) { out.push(`${bundleLabel(b)}: Tickets and the ledger differ on ${pad5(n)}.`); break; }
  }
  return out;
}

export const soldText = (t: ShopTotals) => `${plural(t.sold)} sold${t.returned ? `, ${t.returned.toLocaleString("en-IN")} returned` : ""}${t.unsold ? `, ${t.unsold.toLocaleString("en-IN")} kept` : ""}`;
