import { ownTheme } from "./storefront/themes";
import { useMemo } from "react";
import { addDays, istDate } from "./draws";
import { LIVE_REFRESH_MS, liveShop } from "./live";
import { usePremium } from "./store";
import { buildWorld, type Shop } from "./world";
import { buildZones, type Zone } from "./zones";

export interface DemoWorld {
  shops: Shop[];
  zones: Zone[];
}

/**
 * The synthetic district plus, when the seller has set a location and is
 * sharing, the seller's own shop, so both sides of the demo connect.
 */
export function useDemoWorld(now: number): DemoWorld {
  const today = istDate(now);
  const base = useMemo(() => buildWorld([today, addDays(today, 1)]), [today]);
  // Zones are recalculated monthly from all shops; a new shop does not reshape them mid-month.
  const zones = useMemo(() => buildZones(base.map((s) => s.loc)), [base]);
  const { seller } = usePremium();
  // Synthetic shops sell numbers as the draw nears; recomputed on each live refresh.
  const tick = Math.floor(now / LIVE_REFRESH_MS) * LIVE_REFRESH_MS;
  const live = useMemo(() => base.map((s) => liveShop(s, tick)), [base, tick]);
  const shops = useMemo(() => {
    if (!seller.sharing || !seller.loc) return live;
    const own: Shop = {
      id: "own",
      name: seller.name.trim() || "Your shop",
      phone: seller.phone.trim() || "Not set",
      loc: seller.loc,
      updatedMinutesAgo: seller.updatedAt ? Math.max(0, Math.floor((tick - seller.updatedAt) / 60_000)) : 0,
      // "Out of stock" shows every number as sold to customers, without changing the seller's records.
      batches: seller.outOfStock ? seller.batches.map((b) => ({ ...b, sold: Array.from({ length: b.to - b.from + 1 }, (_, k) => b.from + k) })) : seller.batches,
      theme: ownTheme(seller.theme).id,
      own: true
    };
    return [own, ...live];
  }, [live, seller, tick]);
  return { shops, zones };
}

/** Compress a sorted list of numbers into readable ranges: 54650–54655, 54657. */
export function ranges(nums: number[]): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < nums.length) {
    let j = i;
    while (j + 1 < nums.length && (nums[j + 1] ?? 0) === (nums[j] ?? 0) + 1) j++;
    const a = String(nums[i]).padStart(5, "0");
    const b = String(nums[j]).padStart(5, "0");
    out.push(i === j ? a : `${a}–${b}`);
    i = j + 1;
  }
  return out;
}
