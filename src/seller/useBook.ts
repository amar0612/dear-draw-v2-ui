import { useMemo } from "react";
import { usePremium } from "../premium/store";
import { soldLines } from "./book";
import { bundleOutcome, drawIdOfBundle } from "./domain";
import { salePrices } from "./sales";
import { useSettleDraws } from "./settle";
import { useShopLedger } from "./store";
import { useShopResults } from "./useShopResults";

/** The whole book, worked out from the seller's tickets and the published results. */
export function useBook(now: number) {
  // The Tickets page writes the book: stock as it is added, and what was left at draw time.
  useSettleDraws(now);
  const ledger = useShopLedger();
  const { seller } = usePremium();
  const { bundles, credit, sellerPrizes } = ledger;
  const { results, loading, error } = useShopResults(bundles);
  const rows = useMemo(() => {
    const prices = salePrices(seller.batches, bundles);
    return bundles.map((b) => bundleOutcome(b, results.get(drawIdOfBundle(b)), prices.get(b.id), sellerPrizes));
  }, [bundles, results, seller.batches, sellerPrizes]);
  const sold = useMemo(() => soldLines(bundles, seller.batches, credit, now), [bundles, seller.batches, credit, now]);
  return { ledger, seller, rows, sold, loading, error };
}
