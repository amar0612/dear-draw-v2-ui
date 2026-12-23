import { formatRupees, periodRange, round2 } from "../ledger/domain";
import { addDays, drawInstant, SLOTS } from "../premium/draws";
import { SLOT_LABEL, type DrawSlot } from "../premium/receipt";
import { agencies, boughtLines, customers, plural, type SoldLine } from "./book";
import { shopTotals, type BundleOutcome, type ShopTotals } from "./domain";
import type { Span } from "./desks/view";

/** What the book says about the trade. Only what already happened is counted; nothing here guesses at a draw. */

export const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** The period before this one, up to the same moment in it, so half a week is not measured against a whole one. */
export function before(rows: BundleOutcome[], span: Span, first: string, now: number): BundleOutcome[] {
  if (span === "all") return [];
  const eve = addDays(first, -1);
  const [from, to] = span === "day" ? [eve, eve] as const : periodRange(span, eve);
  const until = now - (Date.parse(first) - Date.parse(from));
  return rows.filter(({ bundle: b }) => b.date >= from && b.date <= to && drawInstant(b.date, b.slot) <= until);
}
/** Change in percent, or nothing when there is nothing to compare with. */
export const change = (now: number, was: number): number | null => (was > 0 ? Math.round(((now - was) / was) * 100) : null);

export interface SlotLine { slot: DrawSlot; label: string; draws: number; t: ShopTotals }
export const bySlot = (rows: BundleOutcome[]): SlotLine[] =>
  SLOTS.map((slot) => { const mine = rows.filter((r) => r.bundle.slot === slot); return { slot, label: SLOT_LABEL[slot].replace("Dear ", ""), draws: new Set(mine.map((r) => r.bundle.date)).size, t: shopTotals(mine) }; }).filter((x) => x.draws);

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export interface DayLine { label: string; days: number; sold: number }
/** Tickets sold on an average Monday, Tuesday and so on. */
export function byWeekday(rows: BundleOutcome[]): DayLine[] {
  const sold = DAYS.map(() => 0);
  const seen = DAYS.map(() => new Set<string>());
  for (const r of rows) {
    const d = (new Date(`${r.bundle.date}T00:00:00Z`).getUTCDay() + 6) % 7;
    sold[d] = (sold[d] ?? 0) + r.sold;
    seen[d]?.add(r.bundle.date);
  }
  return DAYS.map((label, i) => { const days = seen[i]?.size ?? 0; return { label, days, sold: days ? Math.round((sold[i] ?? 0) / days) : 0 }; });
}

export interface AgencyLine { name: string; tickets: number; price: number; amount: number }
export const agencyPrices = (rows: BundleOutcome[]): AgencyLine[] =>
  agencies(boughtLines(rows.map((r) => r.bundle)).filter((l) => l.price > 0)).map((a) => ({ name: a.name, tickets: a.tickets, amount: a.amount, price: round2(a.amount / a.tickets) })).sort((a, b) => a.price - b.price);

export interface Finding { id: string; title: string; text: string }
/** Plain sentences, each a sum anyone can check on the desks. */
export function findings(rows: BundleOutcome[], sold: SoldLine[]): Finding[] {
  const t = shopTotals(rows);
  if (!t.tickets) return [];
  const out: Finding[] = [];
  const prizes = round2(t.unsoldPrizes + t.sellerSold + t.sellerKept);
  if (prizes > 0) {
    const own = round2(t.profit - prizes);
    out.push({ id: "trade", title: `${formatRupees(Math.abs(own))} ${own < 0 ? "loss" : "profit"} without prizes`, text: `This is what buying and selling alone made. Prize money of ${formatRupees(prizes)} comes on top, and cannot be counted on.` });
  }
  if (t.unsoldLoss > 0) out.push({ id: "kept", title: `${formatRupees(t.unsoldLoss)} lost on tickets you kept`, text: `${plural(t.unsoldLosers)} were not sold, not returned and won nothing. Returned before the draw, they are refunded.` });
  const slots = bySlot(rows).filter((s) => s.draws >= 3).sort((a, b) => share(b.t.sold, b.t.tickets) - share(a.t.sold, a.t.tickets));
  const [top, low] = [slots[0], slots.at(-1)];
  if (top && low && share(top.t.sold, top.t.tickets) >= share(low.t.sold, low.t.tickets) + 5) out.push({ id: "slot", title: `${top.label} sells best`, text: `You sold ${share(top.t.sold, top.t.tickets)}% of what you bought for it, against ${share(low.t.sold, low.t.tickets)}% for ${low.label}.` });
  const days = byWeekday(rows).filter((d) => d.days >= 2).sort((a, b) => b.sold - a.sold);
  if (days[1] && days[2] && days[0] && days[0].sold >= days[1].sold * 1.05) out.push({ id: "day", title: `${days[0].label} is your busiest day`, text: `About ${plural(days[0].sold)} sold on each one so far.` });
  const [cheap, ...others] = agencyPrices(rows);
  const dear = others.at(-1);
  if (cheap && dear && dear.price > cheap.price) out.push({ id: "agency", title: `${cheap.name} is cheaper`, text: `${formatRupees(cheap.price)} a ticket, against ${formatRupees(dear.price)} from ${dear.name}.` });
  const best = customers(sold).find((c) => !c.unknown);
  if (best) out.push({ id: "customer", title: `${best.name} buys the most`, text: `${plural(best.tickets)} for ${formatRupees(best.amount)}${best.due > 0 ? `, with ${formatRupees(best.due)} still to pay` : ""}.` });
  return out;
}
