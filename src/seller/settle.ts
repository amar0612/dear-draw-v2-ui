import { useEffect } from "react";
import { DEFAULT_PRICE } from "../ledger/domain";
import { drawInstant, istDate } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { heldIn, isPast } from "../premium/stock";
import { premiumStore } from "../premium/store";
import { isExpiredBundle, pad5, type Bundle } from "./domain";
import { shopLedgerStore } from "./store";

/** The ledger bundle for the same tickets, whether brought in from the desk or read from a receipt. */
export const ledgerTwin = (b: StockBatch, bundles: Bundle[]) =>
  bundles.find((x) => x.deskId === b.id) ??
  bundles.find((x) => !x.deskId && x.date === b.drawDate && x.slot === b.slot && x.series === b.series && x.from === b.from && x.to === b.to);

/**
 * At draw time, tickets that were not sold become unsold in the shop ledger,
 * including those still on hold. Each desk batch is written once.
 *
 * A bundle already in the ledger keeps every count the seller entered there.
 * If it came from a receipt and no sale was ever marked on the desk, only the tickets on
 * hold are added: the rest may well have sold without being marked.
 */
export function settleDraws(now: number) {
  const due = premiumStore().get().seller.batches.filter((b) => !b.settled && isPast(b, now));
  if (!due.length) return;
  const ledger = shopLedgerStore();
  const today = istDate(now);
  const add: Bundle[] = [];
  for (const b of due) {
    if (isExpiredBundle({ date: b.drawDate }, today)) continue;
    const at = new Date(drawInstant(b.drawDate, b.slot)).toISOString();
    const sold = new Set(b.sold);
    const held = new Set(heldIn(b).map((h) => h.n));
    const open: number[] = [];
    for (let n = b.from; n <= b.to; n++) if (!sold.has(n)) open.push(n);
    const twin = ledgerTwin(b, ledger.get().bundles);
    if (!twin) {
      add.push({
        id: `desk-${b.id}`, date: b.drawDate, slot: b.slot, series: b.series, perNumber: b.perNumber, from: b.from, to: b.to,
        buyPrice: 0, sellPrice: DEFAULT_PRICE, supplier: "From desk stock", paid: "now",
        unsold: Object.fromEntries(open.map((n) => [pad5(n), b.perNumber])), ...(open.length ? { unsoldAt: at } : {}), deskId: b.id, addedAt: new Date(now).toISOString()
      });
      continue;
    }
    const marked = (sold.size > 0 || !!twin.deskId) && !Object.keys(twin.unsold).length;
    const unsold = { ...twin.unsold };
    let changed = false;
    for (const n of open) {
      const key = pad5(n);
      const room = twin.perNumber - (twin.returned?.[key] ?? 0);
      if (key in unsold || room < 1 || !(marked || held.has(n))) continue;
      unsold[key] = room;
      changed = true;
    }
    if (changed) ledger.updateBundle(twin.id, (x) => ({ ...x, unsold, unsoldAt: x.unsoldAt && x.unsoldAt > at ? x.unsoldAt : at }));
  }
  if (add.length) ledger.addBundles(add);
  const ids = new Set(due.map((b) => b.id));
  premiumStore().update((s) => ({
    ...s,
    seller: { ...s.seller, batches: s.seller.batches.map((b) => (ids.has(b.id) ? { ...b, holds: [], lapsed: heldIn(b).length, settled: true } : b)) }
  }));
}

/** Keeps the ledger up to date while a seller page is open, and catches up when one is opened later. */
export function useSettleDraws(now: number) {
  useEffect(() => settleDraws(now), [now]);
}
