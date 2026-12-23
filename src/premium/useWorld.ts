import { ownTheme } from "./storefront/themes";
import { isChecked } from "./check/practice";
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
 * The synthetic district plus, when the seller's shop is checked and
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
    if (!seller.sharing || !seller.loc || !isChecked(seller)) return live;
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
