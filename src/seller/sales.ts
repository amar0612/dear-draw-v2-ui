import { DEFAULT_PRICE, round2 } from "../ledger/domain";
import { istDate } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { heldIn, markLeft, recordSales, returnedIn } from "../premium/stock";
import { premiumStore } from "../premium/store";
import { shopLedgerStore } from "./store";
import { ledgerTwin } from "./settle";
import { pad5, type Bundle } from "./domain";

export const UNKNOWN = "Unknown customer";
export interface SaleInput { who: string; price: number; credit: boolean }

const batchNow = (id: string) => premiumStore().get().seller.batches.find((b) => b.id === id);
const tidy = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 40);

/** 12101–12105, 12107 */
export function rangeText(nums: number[]): string {
  const s = [...nums].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (s[j + 1] === (s[j] ?? 0) + 1) j++;
    out.push(i === j ? pad5(s[i] ?? 0) : `${pad5(s[i] ?? 0)}–${pad5(s[j] ?? 0)}`);
    i = j + 1;
  }
  return out.join(", ");
}
const noteFor = (b: StockBatch, nums: number[]) => `${b.series} ${rangeText(nums)}, ${nums.length * b.perNumber} ${nums.length * b.perNumber === 1 ? "ticket" : "tickets"}`;

/** Numbers in a row that can still be sold. Those on hold are promised to someone and those returned are gone, so both are left alone. */
export function openInRow(b: StockBatch, from: number, to: number): number[] {
  const skip = new Set([...b.sold, ...returnedIn(b), ...heldIn(b).map((h) => h.n)]);
  const out: number[] = [];
  for (let n = Math.max(from, b.from); n <= Math.min(to, b.to); n++) if (!skip.has(n)) out.push(n);
  return out;
}

/** Marks numbers sold with a name and price. A sale on credit is also written in the credit book, as one entry. */
export function sellNumbers(b: StockBatch, nums: number[], { who, price, credit }: SaleInput) {
  if (!nums.length) return;
  for (const n of nums) undoSale(b.id, n);
  const party = tidy(who);
  const at = Date.now();
  const id = credit ? `cr${at.toString(36)}${nums[0] ?? 0}` : null;
  recordSales(b.id, nums.map((n) => ({ n, at, price, ...(party ? { who: party } : {}), ...(id ? { credit: id } : {}) })));
  if (id) {
    shopLedgerStore().addCredit({ id, kind: "customer", party, date: istDate(at), type: "given", amount: round2(nums.length * b.perNumber * price), note: noteFor(b, nums), addedAt: new Date(at).toISOString() });
  }
}

/** Puts a sold number back. What it added to the credit book is taken off again. */
export function undoSale(batchId: string, n: number) {
  const b = batchNow(batchId);
  if (!b?.sold.includes(n)) return;
  const sale = b.sales?.find((s) => s.n === n);
  markLeft(batchId, n);
  if (!sale?.credit) return;
  const rest = (batchNow(batchId)?.sales ?? []).filter((s) => s.credit === sale.credit);
  const ledger = shopLedgerStore();
  if (!rest.length) ledger.removeCredit(sale.credit);
  else ledger.updateCredit(sale.credit, (e) => ({ ...e, amount: round2(rest.length * b.perNumber * (sale.price ?? usualPrice(b))), note: noteFor(b, rest.map((s) => s.n)) }));
}

/** The selling price set for these tickets in the shop ledger. */
export const usualPrice = (b: StockBatch, bundles: Bundle[] = shopLedgerStore().get().bundles) => ledgerTwin(b, bundles)?.sellPrice ?? DEFAULT_PRICE;

/** For each ledger bundle, the numbers sold on the Tickets page at a price of their own. */
export function salePrices(batches: StockBatch[], bundles: Bundle[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const b of batches) {
    const priced = (b.sales ?? []).filter((s) => s.price !== undefined);
    const twin = priced.length ? ledgerTwin(b, bundles) : undefined;
    if (twin) out.set(twin.id, new Map(priced.map((s) => [pad5(s.n), s.price ?? 0])));
  }
  return out;
}
