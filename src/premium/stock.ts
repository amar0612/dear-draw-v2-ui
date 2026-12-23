import { drawInstant } from "./draws";
import { batchCount, type DrawSlot, type Hold, type StockBatch } from "./receipt";
import { premiumStore } from "./store";

/** What a seller does with numbers they hold. A number is left, on hold or sold, never two at once. */

export const heldIn = (b: StockBatch): Hold[] => b.holds ?? [];
export const isPast = (b: Pick<StockBatch, "drawDate" | "slot">, now: number) => drawInstant(b.drawDate, b.slot) <= now;

export interface Counts { all: number; sold: number; held: number; left: number }
export function countStock(bs: StockBatch[]): Counts {
  const c = { all: 0, sold: 0, held: 0, left: 0 };
  for (const b of bs) {
    c.all += batchCount(b);
    c.sold += b.sold.length;
    c.held += heldIn(b).length;
  }
  c.left = c.all - c.sold - c.held;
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

export const markSold = (id: string, n: number) =>
  change(id, (b) => ({ ...b, sold: b.sold.includes(n) ? b.sold : [...b.sold, n], holds: heldIn(b).filter((h) => h.n !== n) }));
export const markLeft = (id: string, n: number) =>
  change(id, (b) => ({ ...b, sold: b.sold.filter((k) => k !== n), holds: heldIn(b).filter((h) => h.n !== n) }));
export const putOnHold = (id: string, n: number, who: string) =>
  change(id, (b) => {
    const name = who.replace(/\s+/g, " ").trim().slice(0, 40);
    return { ...b, sold: b.sold.filter((k) => k !== n), holds: [...heldIn(b).filter((h) => h.n !== n), { n, at: Date.now(), ...(name ? { who: name } : {}) }] };
  });
/** Sells every number from `from` to `to`. Numbers on hold are promised to someone, so they stay on hold. */
export const sellRow = (id: string, from: number, to: number) =>
  change(id, (b) => {
    const skip = new Set([...b.sold, ...heldIn(b).map((h) => h.n)]);
    const add = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).filter((n) => n >= b.from && n <= b.to && !skip.has(n));
    return { ...b, sold: [...b.sold, ...add] };
  });
