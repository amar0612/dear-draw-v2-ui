import { formatRupees, round2, type TierId } from "../ledger/domain";
import { drawInstant } from "../premium/draws";
import type { DrawSlot, Sale, StockBatch } from "../premium/receipt";
import { afterTax, claimKey, ledgerTwin, pad5, rangeText, returnedCount, sellerPrize, ticketsIn, type Bundle, type BundleOutcome, type CreditEntry } from "./domain";
import { UNKNOWN } from "./sales";

/** The ledger's desks, each worked out from the same bundles, sales and results. */

export interface SoldLine {
  key: string;
  bundle: Bundle;
  /** Set when the sale is still on the Tickets page, so its details can be corrected. */
  batchId?: string;
  date: string;
  slot: DrawSlot;
  series: string;
  nums: number[];
  text: string;
  tickets: number;
  price: number;
  amount: number;
  who?: string;
  credit?: CreditEntry;
  /** Still to be paid. */
  due: number;
}

/** Tickets sold, by customer. Before the draw, only numbers marked sold; after it, everything neither kept nor returned. */
export function soldLines(bundles: Bundle[], batches: StockBatch[], credit: CreditEntry[], now: number): SoldLine[] {
  const entries = new Map(credit.map((e) => [e.id, e]));
  const desk = new Map<string, StockBatch>();
  for (const x of batches) { const t = ledgerTwin(x, bundles); if (t) desk.set(t.id, x); }
  const out: SoldLine[] = [];
  for (const b of bundles) {
    const batch = desk.get(b.id);
    const sales = new Map((batch?.sales ?? []).map((s) => [s.n, s]));
    const marked = drawInstant(b.date, b.slot) > now ? new Set(batch?.sold) : null;
    const mine = new Map<string, SoldLine>();
    for (let n = b.from; n <= b.to; n++) {
      if (marked && !marked.has(n)) continue;
      const num = pad5(n);
      const tickets = b.perNumber - (b.returned?.[num] ?? 0) - (b.unsold[num] ?? 0);
      if (tickets <= 0) continue;
      const s: Partial<Sale> = sales.get(n) ?? {};
      const price = s.price ?? b.sellPrice;
      const entry = s.credit ? entries.get(s.credit) : undefined;
      const who = b.winners?.[num] ?? s.who;
      const key = `${b.id}|${who?.toLowerCase() ?? ""}|${price}|${entry?.id ?? ""}`;
      const l = mine.get(key) ?? { key, bundle: b, ...(batch ? { batchId: batch.id } : {}), date: b.date, slot: b.slot, series: b.series, nums: [], text: "", tickets: 0, price, amount: 0, ...(who ? { who } : {}), ...(entry ? { credit: entry } : {}), due: 0 };
      l.nums.push(n);
      l.tickets += tickets;
      l.amount = round2(l.amount + tickets * price);
      mine.set(key, l);
    }
    for (const l of mine.values()) out.push({ ...l, text: rangeText(l.nums), due: l.credit ? Math.max(0, round2(l.credit.amount - (l.credit.settled ?? 0))) : 0 });
  }
  // One credit can stand behind several lines. What is due on it is shared between them, so no total counts it twice.
  const by = new Map<string, SoldLine[]>();
  for (const l of out) if (l.credit) by.set(l.credit.id, [...(by.get(l.credit.id) ?? []), l]);
  for (const ls of by.values()) {
    const [due, all] = [ls[0]?.due ?? 0, ls.reduce((s, l) => s + l.amount, 0)];
    let left = due;
    ls.forEach((l, i) => { l.due = i === ls.length - 1 || !all ? round2(left) : round2((due * l.amount) / all); left -= l.due; });
  }
  return out.sort(latest);
}
const latest = (a: { date: string; slot: DrawSlot }, b: { date: string; slot: DrawSlot }) => drawInstant(b.date, b.slot) - drawInstant(a.date, a.slot);

export interface Group<T> { name: string; unknown: boolean; tickets: number; amount: number; due: number; lines: T[] }
function groupBy<T extends { tickets: number; amount: number; due: number }>(lines: T[], nameOf: (l: T) => string | undefined, none: string): Group<T>[] {
  const by = new Map<string, Group<T>>();
  for (const l of lines) {
    const name = nameOf(l);
    const k = name?.trim().toLowerCase() ?? "";
    const g = by.get(k) ?? { name: name ?? none, unknown: !name, tickets: 0, amount: 0, due: 0, lines: [] };
    g.tickets += l.tickets;
    g.amount = round2(g.amount + l.amount);
    g.due = round2(g.due + l.due);
    g.lines.push(l);
    by.set(k, g);
  }
  return [...by.values()].sort((a, b) => Number(a.unknown) - Number(b.unknown) || b.amount - a.amount);
}
export const customers = (lines: SoldLine[]) => groupBy(lines, (l) => l.who, UNKNOWN);

export interface BoughtLine { bundle: Bundle; tickets: number; price: number; amount: number; due: number }
export const boughtLines = (bundles: Bundle[]): BoughtLine[] =>
  bundles.map((b) => { const amount = round2(ticketsIn(b) * b.buyPrice); return { bundle: b, tickets: ticketsIn(b), price: b.buyPrice, amount, due: b.paid === "credit" ? Math.max(0, round2(amount - (b.paidSoFar ?? 0))) : 0 }; })
    .sort((x, y) => latest(x.bundle, y.bundle) || x.bundle.from - y.bundle.from);
export const agencies = (lines: BoughtLine[]) => groupBy(lines, (l) => l.bundle.supplier, "");

export interface PrizeLine {
  key: string;
  bundle: Bundle;
  number: string;
  tierId: TierId;
  tierLabel: string;
  part: "sold" | "kept" | "returned";
  tickets: number;
  /** Ticket prize the shop gets, only on tickets it kept. */
  prize: number;
  /** Seller prize. */
  seller: number;
  /** What the shop earns: its seller prize, and the ticket prize when it kept the ticket. */
  total: number;
  /** Winning tickets the shop paid the customer for. */
  cashed: number;
  cash: number;
  /** All the agency has to pay the shop: what it earns plus what it paid out. */
  claim: number;
  /** The part of that still to come. */
  due: number;
  collected: boolean;
  /** Who holds a sold winner. */
  sale?: SoldLine;
  buyerPrize: number;
}
export const prizeKey = (p: Pick<PrizeLine, "number" | "tierId" | "part">) => claimKey(p.number, p.tierId, p.part === "kept" ? "kept" : "sold");
export function prizeLines(rows: BundleOutcome[], sold: SoldLine[]): PrizeLine[] {
  const holder = new Map<string, SoldLine>();
  for (const l of sold) for (const n of l.nums) holder.set(`${l.bundle.id}|${n}`, l);
  const out: PrizeLine[] = [];
  for (const { bundle: b, wins } of rows) for (const w of wins) for (const part of ["sold", "kept", "returned"] as const) {
    const tickets = part === "sold" ? w.sold : part === "kept" ? w.unsold : w.returned;
    if (!tickets) continue;
    const seller = part === "returned" ? 0 : round2(tickets * sellerPrize(w.tierId));
    const prize = part === "kept" ? round2(tickets * afterTax(w.tierId, w.each)) : 0;
    const total = round2(prize + seller);
    const key = claimKey(w.number, w.tierId, part === "kept" ? "kept" : "sold");
    // The lottery office pays a 1st prize itself, never the shop.
    const cashed = part === "sold" && w.tierId !== "first" ? Math.min(tickets, b.cashed?.[key] ?? 0) : 0;
    const back = Math.min(cashed, b.cashBack?.[key] ?? 0);
    const got = part !== "returned" && !!b.collected?.includes(key);
    const due = round2((got ? 0 : total) + (cashed - back) * w.each);
    const sale = part === "sold" ? holder.get(`${b.id}|${Number(w.number)}`) : undefined;
    out.push({
      key: `${b.id}|${w.number}|${w.tierId}|${part}`, bundle: b, number: w.number, tierId: w.tierId, tierLabel: w.tierLabel, part, tickets, prize, seller, total,
      cashed, cash: cashed * w.each, claim: round2(total + cashed * w.each), due, collected: part !== "returned" && due === 0, buyerPrize: part === "sold" ? tickets * w.each : 0, ...(sale ? { sale } : {})
    });
  }
  return out.sort((x, y) => latest(x.bundle, y.bundle) || y.total - x.total);
}

export interface UnsoldLine { key: string; bundle: Bundle; nums: string; tickets: number; amount: number }
/** Tickets not sold: given back for a refund, or kept. Tickets for a coming draw are not unsold yet. */
export function unsoldLines(bundles: Bundle[], part: "returned" | "kept", now: number): UnsoldLine[] {
  return bundles.flatMap((b) => {
    if (part === "kept" && drawInstant(b.date, b.slot) > now && b.deskId) return [];
    const m = part === "returned" ? b.returned ?? {} : b.unsold;
    const nums = Object.keys(m).map(Number);
    if (!nums.length) return [];
    const tickets = part === "returned" ? returnedCount(b) : Object.values(m).reduce((s, n) => s + n, 0);
    return [{ key: `${b.id}|${part}`, bundle: b, nums: rangeText(nums), tickets, amount: round2(tickets * (part === "returned" ? b.refundPrice ?? b.buyPrice : b.buyPrice)) }];
  }).sort((x, y) => latest(x.bundle, y.bundle));
}

export const plusMinus = (n: number) => (n > 0 ? `+${formatRupees(n)}` : formatRupees(n));
export const plural = (n: number, one = "ticket") => `${n.toLocaleString("en-IN")} ${one}${n === 1 ? "" : "s"}`;
