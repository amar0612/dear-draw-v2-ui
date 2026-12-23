import { formatRupees, round2 } from "../ledger/domain";
import type { StockBatch } from "../premium/receipt";
import { drawInstant } from "../premium/draws";
import { NO_AGENCY } from "./settle";
import { ledgerTwin, returnedCount, refundOf, ticketsIn, type Bundle, type BundleOutcome, type CreditEntry, type Edit } from "./domain";

export type FeedKind = "win" | "sale" | "credit" | "paid" | "return" | "stock" | "loss" | "close";
export interface FeedItem { id: string; at: number; kind: FeedKind; text: string; amount: string; bundle?: string }

const tickets = (n: number) => `${n.toLocaleString("en-IN")} ${n === 1 ? "ticket" : "tickets"}`;
const DRAW = { "1pm": "1 PM", "6pm": "6 PM", "8pm": "8 PM" } as const;

/** The latest things that happened in the shop's book, newest first. Everything here is worked out from the ledger itself. */
export function ledgerFeed(rows: BundleOutcome[], bundles: Bundle[], batches: StockBatch[], credit: CreditEntry[], now: number, max = 20, history: Edit[] = []): FeedItem[] {
  const out: FeedItem[] = [];
  const add = (i: FeedItem) => { if (Number.isFinite(i.at) && i.at <= now) out.push(i); };
  const drawn = new Map<string, BundleOutcome[]>();
  for (const r of rows) {
    const b = r.bundle;
    const at = drawInstant(b.date, b.slot);
    add({ id: `${b.id}-in`, at: Date.parse(b.addedAt), kind: "stock", text: b.supplier === NO_AGENCY ? "New tickets added" : `Tickets from ${b.supplier}`, amount: tickets(r.tickets), bundle: b.id });
    if (r.returned && b.returnedAt) add({ id: `${b.id}-back`, at: Date.parse(b.returnedAt), kind: "return", text: `${tickets(returnedCount(b))} returned`, amount: `+${formatRupees(refundOf(b))}`, bundle: b.id });
    if (at <= now) drawn.set(`${b.date}|${b.slot}`, [...(drawn.get(`${b.date}|${b.slot}`) ?? []), r]);
    if (r.unsoldPrizes) add({ id: `${b.id}-win`, at: at + 2, kind: "win", text: "You won on tickets you kept", amount: `+${formatRupees(r.unsoldWinNet)}`, bundle: b.id });
    if (r.soldPrizes) add({ id: `${b.id}-buyers`, at: at + 1, kind: "win", text: "Your buyers won", amount: formatRupees(r.soldPrizes), bundle: b.id });
  }
  for (const [k, rs] of drawn) {
    const b = rs[0]?.bundle;
    if (!b || rs.some((r) => r.status === "waiting")) continue;
    const profit = round2(rs.reduce((s, r) => s + r.profit, 0));
    add({ id: `${k}-close`, at: drawInstant(b.date, b.slot) + 3, kind: profit < 0 ? "loss" : "close", text: `${DRAW[b.slot]} draw closed`, amount: `${profit > 0 ? "+" : ""}${formatRupees(profit)}`, bundle: b.id });
  }
  for (const b of batches) {
    const twin = ledgerTwin(b, bundles);
    // Numbers sold together are one line.
    const sold = new Map<string, { who?: string; at: number; n: number; money: number; credit: boolean }>();
    for (const s of b.sales ?? []) {
      const key = `${s.who ?? ""}|${s.at}`;
      const g = sold.get(key) ?? { ...(s.who ? { who: s.who } : {}), at: s.at, n: 0, money: 0, credit: !!s.credit };
      g.n += b.perNumber;
      g.money = round2(g.money + b.perNumber * (s.price ?? twin?.sellPrice ?? 7));
      sold.set(key, g);
    }
    for (const [key, g] of sold) add({ id: `${b.id}-${key}`, at: g.at, kind: g.credit ? "credit" : "sale", text: `${g.who ?? "Unknown customer"} ${g.credit ? "took" : "bought"} ${tickets(g.n)}${g.credit ? " on credit" : ""}`, amount: formatRupees(g.money), ...(twin ? { bundle: twin.id } : {}) });
  }
  const fromSales = new Set(batches.flatMap((b) => (b.sales ?? []).map((s) => s.credit)).filter(Boolean));
  for (const e of credit) {
    if (fromSales.has(e.id)) continue;
    const customer = e.kind === "customer";
    add({ id: e.id, at: Date.parse(e.addedAt), kind: e.type === "paid" ? "paid" : "credit", text: e.type === "paid" ? (customer ? `${e.party} paid you` : `You paid ${e.party}`) : customer ? `${e.party} took credit` : `Credit from ${e.party}`, amount: formatRupees(e.amount) });
  }
  // Money paid at one time by one person is one line.
  const paid = new Map<string, NonNullable<Edit["paid"]> & { at: string }>();
  for (const e of history) if (e.paid?.amount) {
    const key = `${e.at}|${e.paid.kind}|${e.paid.party}`;
    paid.set(key, { ...e.paid, at: e.at, amount: round2((paid.get(key)?.amount ?? 0) + e.paid.amount) });
  }
  for (const [key, p] of paid) if (p.amount > 0) add({ id: `paid-${key}`, at: Date.parse(p.at), kind: "paid", text: p.kind === "customer" ? `${p.party} paid you` : `You paid ${p.party}`, amount: formatRupees(p.amount) });
  return out.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id)).slice(0, max);
}

/** Tickets in bundles whose draw is still to come: paid for, but not yet profit or loss. */
export const stillToCome = (rows: BundleOutcome[]) => rows.reduce((s, r) => ({ tickets: s.tickets + ticketsIn(r.bundle), cost: round2(s.cost + r.cost) }), { tickets: 0, cost: 0 });
