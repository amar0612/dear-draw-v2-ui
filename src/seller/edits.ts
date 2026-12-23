import { formatDrawDate } from "../domain/time";
import { formatRupees, PRIZES, round2, type TierId } from "../ledger/domain";
import { istDate } from "../premium/draws";
import { SLOT_LABEL } from "../premium/receipt";
import { premiumStore } from "../premium/store";
import { claimKey, pad5, type Bundle, type BundleOutcome, type BundleWin, type CreditEntry, type Edit, type SellerPrizes } from "./domain";
import { shopLedgerStore } from "./store";
import type { SoldLine } from "./book";

/**
 * The only ways to change something in the shop ledger. Each gives back a draft:
 * nothing changes until it is applied, so the page can show it and ask first.
 * Applying it also writes what it was before and what it is now in the history,
 * which nothing here can delete.
 */
export interface Draft { edits: Edit[]; apply: () => void }
type Pair = [field: string, from: string, to: string];
let n = 0;
const stamp = () => `e${Date.now().toString(36)}${(n++).toString(36)}`;

export const rangeOf = (b: Pick<Bundle, "from" | "to">) => (b.to > b.from ? `${pad5(b.from)}–${pad5(b.to)}` : pad5(b.from));
export const drawOf = (b: Pick<Bundle, "date" | "slot">) => `${SLOT_LABEL[b.slot]}, ${formatDrawDate(b.date, "short")}`;
export const bundleLabel = (b: Pick<Bundle, "date" | "slot" | "series" | "from" | "to">) => `${b.series} ${rangeOf(b)} · ${drawOf(b)}`;

export const askText = (r: BundleOutcome) => `Did you have ${r.firstToConfirm?.series} ${r.firstToConfirm?.number}, the 1st prize of ${drawOf(r.bundle)}?`;

const write = (item: string, label: string, pairs: Pair[], paid?: Edit["paid"]): Edit[] => {
  const at = new Date().toISOString();
  return pairs.filter(([, a, b]) => a !== b).map(([field, from, to]) => ({ id: stamp(), at, item, label, field, from, to, ...(paid && field === PAID ? { paid } : {}) }));
};
export const changeOf = (b: Bundle, pairs: Pair[]) => write(b.id, bundleLabel(b), pairs);
export const PAID = "Paid so far";
const how = (p: "now" | "credit") => (p === "credit" ? "On credit" : "Cash");
const setBundle = (b: Bundle, edits: Edit[], fn: (x: Bundle) => Bundle): Draft => ({
  edits, apply: () => shopLedgerStore().edit(edits, (s) => ({ ...s, bundles: s.bundles.map((x) => (x.id === b.id ? fn(x) : x)) }))
});

export type Purchase = Pick<Bundle, "supplier" | "buyPrice" | "sellPrice" | "paid"> & { paidSoFar: number; refundReceived: boolean };
export function editPurchase(b: Bundle, p: Purchase) {
  const was = b.paidSoFar ?? 0;
  const now = p.paid === "credit" ? p.paidSoFar : 0;
  return setBundle(b, write(b.id, bundleLabel(b), [
    ["Agency", b.supplier, p.supplier], ["Price per ticket", formatRupees(b.buyPrice), formatRupees(p.buyPrice)], ["Usual selling price", formatRupees(b.sellPrice), formatRupees(p.sellPrice)],
    ["Payment", how(b.paid), how(p.paid)], [PAID, formatRupees(was), formatRupees(now)], ["Refund received", b.refundReceived ? "Yes" : "No", p.refundReceived ? "Yes" : "No"]
  ], { kind: "supplier", party: p.supplier, amount: round2(now - was) }), (x) => ({ ...x, ...p, paidSoFar: now }));
}

/** Tickets of one number kept or returned. Returns cannot change once the draw has happened. */
export function editCounts(b: Bundle, num: string, next: { unsold: number; returned: number }, after: boolean) {
  const had = { unsold: b.unsold[num] ?? 0, returned: b.returned?.[num] ?? 0 };
  const back = after ? had.returned : Math.max(0, Math.min(next.returned, b.perNumber));
  const kept = Math.max(0, Math.min(next.unsold, b.perNumber - back));
  const put = (m: Record<string, number>, v: number) => {
    const rest = Object.fromEntries(Object.entries(m).filter(([k]) => k !== num));
    return v ? { ...rest, [num]: v } : rest;
  };
  const at = new Date().toISOString();
  return setBundle(b, changeOf(b, [[`${num}, kept unsold`, `${had.unsold}`, `${kept}`], [`${num}, returned`, `${had.returned}`, `${back}`]]), (x) => ({
    ...x, unsold: put(x.unsold, kept), returned: put(x.returned ?? {}, back), unsoldAt: at, ...(back === had.returned ? {} : { returnedAt: at })
  }));
}

const firstText = (f: Bundle["first"]) => (!f ? "Not answered" : !f.held ? "Not held" : f.returned ? "Held, returned" : f.unsold ? "Held, kept unsold" : "Held, sold");
export function editFirst(b: Bundle, first: Bundle["first"]) {
  return setBundle(b, changeOf(b, [["1st prize series", firstText(b.first), firstText(first)]]), (x) => { const next = { ...x }; delete next.first; return first ? { ...next, first } : next; });
}

export function editCollected(b: Bundle, w: Pick<BundleWin, "number" | "tierId" | "tierLabel">, part: "sold" | "kept", yes: boolean) {
  const key = claimKey(w.number, w.tierId, part);
  const had = !!b.collected?.includes(key);
  return setBundle(b, changeOf(b, [[`${w.number}, ${w.tierLabel} money`, had ? "Collected" : "Not collected", yes ? "Collected" : "Not collected"]]), (x) => ({ ...x, collected: [...(x.collected ?? []).filter((k) => k !== key), ...(yes ? [key] : [])] }));
}

export function editPrizes(next: SellerPrizes): Draft {
  const old = shopLedgerStore().get().sellerPrizes;
  const show = (v: number | undefined) => (v === undefined ? "Not set" : formatRupees(v));
  const edits = write("rates", "Seller prize for one ticket", PRIZES.map((p) => [p.label, show(old[p.id as TierId]), show(next[p.id as TierId])]));
  return { edits, apply: () => shopLedgerStore().edit(edits, (s) => { const own = { ...s, sellerPrizes: next }; delete own.samplePrizes; return own; }) };
}

/** How much of one credit entry has been paid. */
export function editSettled(e: CreditEntry, amount: number): Draft {
  const was = e.settled ?? 0;
  const edits = write(e.id, `${e.party}${e.note ? ` · ${e.note}` : ""}`, [[PAID, formatRupees(was), formatRupees(amount)]], { kind: e.kind, party: e.party, amount: round2(amount - was) });
  return { edits, apply: () => shopLedgerStore().edit(edits, (s) => ({ ...s, credit: s.credit.map((x) => (x.id === e.id ? { ...x, settled: amount } : x)) })) };
}
export const editBundlePaid = (b: Bundle, amount: number) => editPurchase(b, { supplier: b.supplier, buyPrice: b.buyPrice, sellPrice: b.sellPrice, paid: b.paid, paidSoFar: amount, refundReceived: !!b.refundReceived });

export interface SaleEdit { who: string; price: number; credit: boolean; settled: number }
/** Who bought these numbers, at what price, and whether they have paid. */
export function editSale(l: SoldLine, next: SaleEdit): Draft {
  const who = next.who.replace(/\s+/g, " ").trim().slice(0, 40);
  const old = l.credit;
  const amount = round2(l.tickets * next.price);
  const at = Date.now();
  const id = old?.id ?? (next.credit ? `cr${at.toString(36)}${l.nums[0] ?? 0}` : undefined);
  const paidNow = next.credit ? Math.min(next.settled, amount) : amount;
  const was = old?.settled ?? 0;
  const label = `${l.series} ${l.text} · ${drawOf(l)}`;
  const edits = write(l.bundle.id, label, [
    ["Customer", l.who ?? "Unknown customer", who || "Unknown customer"], ["Price per ticket", formatRupees(l.price), formatRupees(next.price)],
    ["Payment", old && l.due > 0 ? "On credit" : "Paid", next.credit && paidNow < amount ? "On credit" : "Paid"], ...(id ? [[PAID, formatRupees(old ? was : l.amount), formatRupees(paidNow)] as Pair] : [])
  ], old ? { kind: "customer", party: who, amount: round2(paidNow - was) } : undefined);
  const nums = new Set(l.nums);
  return { edits, apply: () => {
  premiumStore().update((s) => ({
    ...s,
    seller: {
      ...s.seller,
      batches: s.seller.batches.map((b) => (b.id !== l.batchId ? b : {
        ...b,
        sales: [...(b.sales ?? []).filter((x) => !nums.has(x.n)), ...l.nums.map((k) => ({ n: k, at: b.sales?.find((x) => x.n === k)?.at ?? at, price: next.price, ...(who ? { who } : {}), ...(id ? { credit: id } : {}) }))]
      }))
    }
  }));
  shopLedgerStore().edit(edits, (s) => {
    if (!id) return s;
    const entry: CreditEntry = { ...(old ?? { id, kind: "customer", type: "given", date: istDate(at), addedAt: new Date(at).toISOString(), note: `${l.series} ${l.text}, ${l.tickets} ${l.tickets === 1 ? "ticket" : "tickets"}` }), party: who, amount, settled: paidNow };
    return { ...s, credit: old ? s.credit.map((e) => (e.id === id ? entry : e)) : [entry, ...s.credit] };
  });
  } };
}
