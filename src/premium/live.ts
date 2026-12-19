import { drawInstant } from "./draws";
import type { StockBatch } from "./receipt";
import type { Shop } from "./world";

/**
 * Simulated live selling for the synthetic demo shops: as a draw gets
 * closer, more of their numbers sell out. It is deterministic, so every
 * visitor sees the same shop sell the same numbers at the same moment.
 */

export const LIVE_REFRESH_MS = 15_000;

export function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** Share of a batch sold by now: about a fifth a day ahead, most by draw time. */
export function soldShare(drawAt: number, now: number): number {
  const hours = (drawAt - now) / 3600_000;
  if (hours <= 0) return 0.85;
  return Math.min(0.85, 0.18 + 0.62 * Math.max(0, 1 - hours / 30));
}

export function liveBatch(b: StockBatch, now: number): StockBatch {
  const share = soldShare(drawInstant(b.drawDate, b.slot), now);
  const sold = new Set(b.sold);
  for (let n = b.from; n <= b.to; n++) if (hash01(`${b.id}:${n}`) < share) sold.add(n);
  return sold.size === b.sold.length ? b : { ...b, sold: [...sold].sort((x, y) => x - y) };
}

/** A synthetic shop as it stands now. The seller's own shop is never changed. */
export function liveShop(shop: Shop, now: number): Shop {
  if (shop.own) return shop;
  // Each shop "checks in" every 4 to 12 minutes.
  const every = 4 + Math.floor(hash01(shop.id) * 9);
  const minute = Math.floor(now / 60_000);
  return { ...shop, updatedMinutesAgo: (minute + Math.floor(hash01(`${shop.id}#`) * every)) % every, batches: shop.batches.map((b) => liveBatch(b, now)) };
}
