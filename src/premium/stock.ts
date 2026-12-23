import { DEFAULT_PRICE } from "../ledger/domain";
import { drawInstant } from "./draws";
import { batchCount, type DrawSlot, type Hold, type Sale, type StockBatch } from "./receipt";
import { premiumStore } from "./store";

/** What a seller does with numbers they hold. A number is left, on hold or sold, never two at once. */

export const heldIn = (b: StockBatch): Hold[] => b.holds ?? [];
export const returnedIn = (b: StockBatch): number[] => b.returned ?? [];
export const isPast = (b: Pick<StockBatch, "drawDate" | "slot">, now: number) => drawInstant(b.drawDate, b.slot) <= now;

export interface Counts { all: number; sold: number; held: number; left: number; back: number }
export function countStock(bs: StockBatch[]): Counts {
  const c = { all: 0, sold: 0, held: 0, left: 0, back: 0 };
  for (const b of bs) {
    c.all += batchCount(b);
    c.sold += b.sold.length;
    c.held += heldIn(b).length;
    c.back += returnedIn(b).length;
  }
  c.left = c.all - c.sold - c.held - c.back;
  return c;
}

export interface HeldTicket { batch: StockBatch; hold: Hold }
/** Everything on hold for draws still to come, soonest draw first, then in the order it was put aside. */
export function allHeld(bs: StockBatch[], now: number): HeldTicket[] {
  return bs
    .filter((b) => !isPast(b, now))
    .flatMap((batch) => heldIn(batch).map((hold) => ({ batch, hold })))
    .sort((a, b) => drawInstant(a.batch.drawDate, a.batch.slot) - drawInstant(b.batch.drawDate, b.batch.slot) || a.hold.at - b.hold.at);
}

export interface DrawGroup { key: string; date: string; slot: DrawSlot; at: number; batches: StockBatch[] }
export function byDraw(bs: StockBatch[]): DrawGroup[] {
  const groups = new Map<string, DrawGroup>();
  for (const b of bs) {
    const key = `${b.drawDate}|${b.slot}`;
    const g = groups.get(key) ?? { key, date: b.drawDate, slot: b.slot, at: drawInstant(b.drawDate, b.slot), batches: [] };
    g.batches.push(b);
    groups.set(key, g);
  }
  for (const g of groups.values()) g.batches.sort((a, b) => a.from - b.from);
  return [...groups.values()].sort((a, b) => a.at - b.at);
}

function change(id: string, fn: (b: StockBatch) => StockBatch) {
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: s.seller.batches.map((b) => (b.id === id && !isPast(b, Date.now()) ? fn(b) : b)) } }));
}

const without = (b: StockBatch, nums: Set<number>): StockBatch => ({ ...b, sold: b.sold.filter((k) => !nums.has(k)), holds: heldIn(b).filter((h) => !nums.has(h.n)), sales: (b.sales ?? []).filter((x) => !nums.has(x.n)), ...(b.returned ? { returned: b.returned.filter((k) => !nums.has(k)) } : {}) });

/** Marks numbers sold with who bought them. */
export const recordSales = (id: string, sales: Sale[]) =>
  change(id, (b) => {
    const clean = without(b, new Set(sales.map((x) => x.n)));
    return { ...clean, sold: [...clean.sold, ...sales.map((x) => x.n)], sales: [...(clean.sales ?? []), ...sales] };
  });
/** A plain sale. A number that was on hold keeps the name and price it was held for. */
export const markSold = (id: string, n: number) => {
  const hold = premiumStore().get().seller.batches.find((b) => b.id === id)?.holds?.find((h) => h.n === n);
  recordSales(id, [{ n, at: Date.now(), ...(hold?.price === undefined ? {} : { price: hold.price }), ...(hold?.who ? { who: hold.who } : {}) }]);
};
export const markLeft = (id: string, n: number) => change(id, (b) => without(b, new Set([n])));
/** Gives numbers back to the agency. They are refunded, and any prize on them is the agency's. */
export const giveBack = (id: string, nums: number[]) =>
  change(id, (b) => {
    const clean = without(b, new Set(nums));
    return { ...clean, returned: [...returnedIn(clean), ...nums].sort((a, z) => a - z) };
  });
export const putOnHold = (id: string, n: number, who: string, price: number = DEFAULT_PRICE) =>
  change(id, (b) => {
    const name = who.replace(/\s+/g, " ").trim().slice(0, 40);
    const clean = without(b, new Set([n]));
    return { ...clean, holds: [...heldIn(clean), { n, at: Date.now(), price, ...(name ? { who: name } : {}) }] };
  });
