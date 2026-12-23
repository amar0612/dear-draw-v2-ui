import { distKm, FREE_RADIUS_KM, type Pt } from "./geo";
import type { DrawSlot, StockBatch } from "./receipt";
import type { Shop } from "./world";
import { zoneOf, type Zone } from "./zones";

export interface Access {
  home: Pt | null;
  unlocked: ReadonlySet<string>;
  statePass: boolean;
}

/** Whether a customer may see this shop in full. */
export function canSee(shop: Shop, zone: Zone | undefined, access: Access): boolean {
  if (access.statePass) return true;
  if (access.home && distKm(access.home, shop.loc) <= FREE_RADIUS_KM) return true;
  return !!zone && access.unlocked.has(zone.id);
}

export function batchesFor(shop: Shop, slot: DrawSlot, date: string): StockBatch[] {
  return shop.batches.filter((b) => b.slot === slot && b.drawDate === date);
}

export function availableIn(b: StockBatch): number[] {
  const sold = new Set([...b.sold, ...(b.holds ?? []).map((h) => h.n), ...(b.returned ?? [])]);
  const out: number[] = [];
  for (let n = b.from; n <= b.to; n++) if (!sold.has(n)) out.push(n);
  return out;
}

/** `listed` counts every number for the draw; those neither available nor sold are on hold. */
export function stockSummary(shop: Shop, slot: DrawSlot, date: string): { available: number; soldOut: number; listed: number } {
  let available = 0;
  let soldOut = 0;
  let listed = 0;
  for (const b of batchesFor(shop, slot, date)) {
    available += availableIn(b).length;
    soldOut += b.sold.length;
    listed += b.to - b.from + 1;
  }
  return { available, soldOut, listed };
}

export interface NumberQuery {
  num: number;
  /** e.g. "78G". When given, only that series matches. */
  series: string | null;
}

export function parseNumberQuery(raw: string): NumberQuery | null {
  const m = /^\s*(?:(\d{2}\s?[A-Z])\s*)?(\d{5})\s*$/i.exec(raw);
  if (!m?.[2]) return null;
  return { num: Number(m[2]), series: m[1] ? m[1].replace(/\s/g, "").toUpperCase() : null };
}

export interface Match {
  shop: Shop;
  zone: Zone | undefined;
  batch: StockBatch;
  num: number;
  visible: boolean;
  diff: number;
  /** Other in-range numbers in the same batch (nearby results only). */
  more?: number;
}

export interface SearchResult {
  exact: Match[];
  /** Exact matches in zones the customer has not unlocked, grouped by zone. */
  locked: { zone: Zone; shops: number }[];
  /** Numbers within ±100 that are in stock, nearest first. Only filled when there is no exact match anywhere. */
  nearby: Match[];
}

export const NEARBY_RANGE = 100;

/** One row per shop batch: its closest number, and how many more are in range. Input is sorted nearest first. */
function closestPerBatch(near: Match[]): Match[] {
  const seen = new Map<string, Match>();
  for (const m of near) {
    const k = `${m.shop.id}|${m.batch.id}`;
    const first = seen.get(k);
    if (first) first.more = (first.more ?? 0) + 1;
    else seen.set(k, { ...m, more: 0 });
  }
  return [...seen.values()];
}

export function searchNumber(shops: Shop[], zones: Zone[], q: NumberQuery, slot: DrawSlot, date: string, access: Access, nearbyLimit = 12): SearchResult {
  const exact: Match[] = [];
  const near: Match[] = [];
  for (const shop of shops) {
    const zone = zoneOf(zones, shop.loc);
    const visible = canSee(shop, zone, access);
    for (const b of batchesFor(shop, slot, date)) {
      if (q.series && b.series !== q.series) continue;
      if (b.to < q.num - NEARBY_RANGE || b.from > q.num + NEARBY_RANGE) continue;
      for (const n of availableIn(b)) {
        const diff = n - q.num;
        if (Math.abs(diff) > NEARBY_RANGE) continue;
        (diff === 0 ? exact : near).push({ shop, zone, batch: b, num: n, visible, diff });
      }
    }
  }
  const lockedMap = new Map<string, { zone: Zone; shops: Set<string> }>();
  for (const m of exact) {
    if (m.visible || !m.zone) continue;
    const e = lockedMap.get(m.zone.id) ?? { zone: m.zone, shops: new Set<string>() };
    e.shops.add(m.shop.id);
    lockedMap.set(m.zone.id, e);
  }
  const byDistance = (a: Match, b: Match) => {
    if (!access.home) return 0;
    return distKm(access.home, a.shop.loc) - distKm(access.home, b.shop.loc);
  };
  near.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || Number(b.visible) - Number(a.visible) || byDistance(a, b));
  return {
    exact: exact.filter((m) => m.visible).sort(byDistance),
    locked: [...lockedMap.values()].map((e) => ({ zone: e.zone, shops: e.shops.size })),
    nearby: exact.length ? [] : closestPerBatch(near).slice(0, nearbyLimit)
  };
}
