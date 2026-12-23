import type { StockBatch } from "./receipt";

const pad = (n: number) => String(n).padStart(5, "0");

export interface Hit {
  batch: StockBatch;
  num: number;
}

/** Find a number in the seller's upcoming stock: exact five digits, or by its ending. */
export function findInStock(batches: StockBatch[], digits: string, series: string | null): Hit[] {
  const out: Hit[] = [];
  for (const b of batches) {
    if (series && b.series !== series) continue;
    if (digits.length === 5) {
      const n = Number(digits);
      if (n >= b.from && n <= b.to) out.push({ batch: b, num: n });
    } else {
      for (let n = b.from; n <= b.to && out.length < 12; n++) if (pad(n).endsWith(digits)) out.push({ batch: b, num: n });
    }
  }
  return out;
}

/** Closest unsold numbers within ±100 in the seller's own stock. */
export function nearestInStock(batches: StockBatch[], n: number, limit = 6): Hit[] {
  const out: (Hit & { d: number })[] = [];
  for (const b of batches) {
    const sold = new Set([...b.sold, ...(b.holds ?? []).map((h) => h.n), ...(b.returned ?? [])]);
    for (let k = Math.max(b.from, n - 100); k <= Math.min(b.to, n + 100); k++) if (!sold.has(k) && k !== n) out.push({ batch: b, num: k, d: Math.abs(k - n) });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, limit);
}

