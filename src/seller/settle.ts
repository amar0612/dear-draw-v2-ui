import { useEffect } from "react";
import { DEFAULT_PRICE, round2 } from "../ledger/domain";
import { drawInstant, istDate } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { heldIn, isPast, returnedIn } from "../premium/stock";
import { premiumStore, usePremium } from "../premium/store";
import { changeOf } from "./edits";
import { isExpiredBundle, pad5, returnedMap, type Bundle } from "./domain";
import { shopLedgerStore } from "./store";

/** The ledger bundle for the same tickets, whether brought in from the desk or read from a receipt. */
export const ledgerTwin = (b: StockBatch, bundles: Bundle[]) =>
  bundles.find((x) => x.deskId === b.id) ??
  bundles.find((x) => !x.deskId && x.date === b.drawDate && x.slot === b.slot && x.series === b.series && x.from === b.from && x.to === b.to);

export const NO_AGENCY = "Agency not written";

/** What the ledger writes for tickets added on the Tickets page. */
const fromDesk = (b: StockBatch, now: number): Bundle => ({
  id: `desk-${b.id}`, date: b.drawDate, slot: b.slot, series: b.series, perNumber: b.perNumber, from: b.from, to: b.to,
  buyPrice: round2(b.buy?.price ?? 0), sellPrice: DEFAULT_PRICE, supplier: b.buy?.supplier || NO_AGENCY, paid: b.buy?.paid ?? "now",
  unsold: {}, returned: returnedMap(b), deskId: b.id, addedAt: new Date(now).toISOString()
});
const same = (a: Record<string, number>, b: Record<string, number>) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

/** The ledger follows the Tickets page until the draw: new tickets appear, returns are counted, tickets taken off go away. */
export function syncDesk(now: number) {
  const ledger = shopLedgerStore();
  const batches = premiumStore().get().seller.batches;
  const coming = batches.filter((b) => !b.settled && !isPast(b, now));
  const add: Bundle[] = [];
  for (const b of coming) {
    const twin = ledgerTwin(b, ledger.get().bundles);
    if (!twin) { add.push(fromDesk(b, now)); continue; }
    if (!twin.deskId && !returnedIn(b).length) continue;
    const returned = twin.deskId ? returnedMap(b) : { ...twin.returned, ...returnedMap(b) };
    if (!same(returned, twin.returned ?? {})) ledger.updateBundle(twin.id, (x) => ({ ...x, returned, returnedAt: new Date(now).toISOString() }));
  }
  if (add.length) ledger.addBundles(add);
  const onDesk = new Set(batches.map((b) => b.id));
  for (const b of ledger.get().bundles) {
    if (!b.deskId || onDesk.has(b.deskId) || drawInstant(b.date, b.slot) <= now) continue;
    ledger.edit(changeOf(b, [["Stock", `${(b.to - b.from + 1) * b.perNumber} tickets`, "Taken off on the Tickets page"]]), (s) => ({ ...s, bundles: s.bundles.filter((x) => x.id !== b.id) }));
  }
}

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
    const back = new Set(returnedIn(b));
    for (let n = b.from; n <= b.to; n++) if (!sold.has(n) && !back.has(n)) open.push(n);
    const twin = ledgerTwin(b, ledger.get().bundles);
    if (!twin) {
      add.push({
        ...fromDesk(b, now),
        unsold: Object.fromEntries(open.map((n) => [pad5(n), b.perNumber])), ...(open.length ? { unsoldAt: at } : {})
      });
      continue;
    }
    const marked = (sold.size > 0 || !!twin.deskId) && !Object.keys(twin.unsold).length;
    const unsold = { ...twin.unsold };
    const returned = twin.deskId ? returnedMap(b) : { ...twin.returned, ...returnedMap(b) };
    let changed = !same(returned, twin.returned ?? {});
    for (const n of open) {
      const key = pad5(n);
      const room = twin.perNumber - (returned[key] ?? 0);
      if (key in unsold || room < 1 || !(marked || held.has(n))) continue;
      unsold[key] = room;
      changed = true;
    }
    if (changed) ledger.updateBundle(twin.id, (x) => ({ ...x, unsold, returned, ...(Object.keys(unsold).length ? { unsoldAt: x.unsoldAt && x.unsoldAt > at ? x.unsoldAt : at } : {}) }));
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
  const { batches } = usePremium().seller;
  useEffect(() => {
    settleDraws(now);
    syncDesk(now);
  }, [now, batches]);
}
