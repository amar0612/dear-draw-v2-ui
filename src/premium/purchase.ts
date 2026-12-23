import type { Purchase, StockBatch } from "./receipt";

export interface PurchaseText { supplier: string; price: string; paid: "now" | "credit" }

/** Most shops buy from the same agency at the same price, so the last purchase is filled in. */
export function lastPurchase(batches: StockBatch[]): PurchaseText {
  const b = [...batches].reverse().find((x) => x.buy)?.buy;
  return { supplier: b?.supplier ?? "", price: b?.price ? String(b.price) : "", paid: b?.paid ?? "now" };
}

/** The purchase, nothing if it was left empty, or what is wrong with it. */
export function readPurchase(t: PurchaseText): Purchase | null | string {
  const supplier = t.supplier.replace(/\s+/g, " ").trim().slice(0, 40);
  const price = t.price.trim() ? Number(t.price) : 0;
  if (!Number.isFinite(price) || price < 0 || price > 10_000) return "The price you paid for one ticket should be a number, like 6.62.";
  if (t.paid === "credit" && !supplier) return "Type the agency's name for tickets taken on credit.";
  return supplier || price ? { supplier, price, paid: t.paid } : null;
}
