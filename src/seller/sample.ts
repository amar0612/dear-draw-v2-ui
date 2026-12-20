import type { Result } from "../api/types";
import { DEFAULT_PRICE } from "../ledger/domain";
import type { DrawSlot } from "../premium/receipt";
import { numbersIn, pad5, SLOT_DEF, type Bundle, type CreditEntry } from "./domain";
import type { ShopLedger } from "./store";

/**
 * Demo-only sample shop ledger built from published (synthetic) results:
 * bundles with unsold tickets, winners among sold and unsold tickets, a
 * 1st-prize number to confirm, stock on credit and customer udhaar.
 * Every name is labelled as a sample. Never used with real data.
 */
export const SHOP_SAMPLE_PREFIX = "sample-shop-";
const SUPPLIERS = ["Sample: Agency One", "Sample: Agency Two"];
const CUSTOMERS = ["Sample customer A", "Sample customer B", "Sample customer C"];
const SAMPLE_BUY = 6;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const slotOf = (defId: string): DrawSlot | null => (Object.entries(SLOT_DEF).find(([, d]) => d === defId)?.[0] as DrawSlot | undefined) ?? null;
const entries = (r: Result, id: string) => r.tiers.find((t) => t.id === id)?.entries ?? [];

export function sampleShopLedger(results: Result[], upcoming: { date: string; slot: DrawSlot } | null, today: string, seed = 11): ShopLedger {
  const rand = rng(seed);
  const at = new Date().toISOString();
  const bundles: Bundle[] = [];
  const credit: CreditEntry[] = [];
  const sorted = [...results].sort((a, b) => a.draw_date.localeCompare(b.draw_date)).slice(-12);
  const mk = (date: string, slot: DrawSlot, start: number, size: number, per: number, k: number): Bundle => ({
    id: `${SHOP_SAMPLE_PREFIX}${bundles.length}`, date, slot, series: `${10 + Math.floor(rand() * 89)}${"ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(rand() * 24)]}`,
    perNumber: per, from: start, to: start + size - 1, buyPrice: SAMPLE_BUY, sellPrice: DEFAULT_PRICE,
    supplier: SUPPLIERS[k % 2] as string, paid: k % 3 === 0 ? "credit" : "now", unsold: {}, addedAt: at
  });
  sorted.forEach((r, i) => {
    const slot = slotOf(r.definition_id);
    if (!slot) return;
    // A bundle that contains a winning number, rotating through the tiers.
    const pick = [entries(r, "third")[0], entries(r, "second")[0], entries(r, "fourth")[0], (entries(r, "first")[0] ?? "").split(" ")[1]][i % 4];
    const win = pick ? Number(pick.length === 4 ? `${Math.floor(rand() * 10)}${pick}` : pick) : Math.floor(rand() * 99000);
    const start = Math.max(0, Math.min(99950, win - Math.floor(rand() * 10)));
    const b = mk(r.draw_date, slot, start, 20, i % 2 ? 5 : 10, i);
    // Some numbers left unsold, including the winner every fourth draw.
    for (const n of numbersIn(b)) if (rand() < 0.25) b.unsold[pad5(n)] = 1 + Math.floor(rand() * b.perNumber);
    if (i % 4 === 0) b.unsold[pad5(win)] = Math.max(1, Math.floor(b.perNumber / 2));
    if (r.scheduled_at) b.unsoldAt = new Date(Date.parse(r.scheduled_at) - 3600e3).toISOString();
    // Some of what was left went back to the agency before the draw, including the winner's
    // series every sixth draw (that prize is then the agency's).
    const returned: Record<string, number> = {};
    const kept: Record<string, number> = {};
    for (const [k, v] of Object.entries(b.unsold)) {
      const back = k === pad5(win) ? (i % 6 === 2 ? v : 0) : Math.floor(v / 2);
      if (back > 0) returned[k] = back;
      if (v - back > 0) kept[k] = v - back;
    }
    b.returned = returned;
    b.unsold = kept;
    if (i % 6 === 2 && !b.unsold[pad5(win)] && !b.returned[pad5(win)]) b.returned[pad5(win)] = 1;
    if (r.scheduled_at && Object.keys(b.returned).length) b.returnedAt = b.unsoldAt;
    bundles.push(b);
    // And a plain bundle with no win.
    const plain = mk(r.draw_date, slot, Math.floor(rand() * 90000), 10, 5, i + 1);
    for (const n of numbersIn(plain)) if (rand() < 0.2) plain.unsold[pad5(n)] = 1 + Math.floor(rand() * 5);
    if (r.scheduled_at) plain.unsoldAt = new Date(Date.parse(r.scheduled_at) - 3600e3).toISOString();
    bundles.push(plain);
  });
  if (upcoming) bundles.push(mk(upcoming.date, upcoming.slot, 31400, 25, 10, 1));
  const c = (kind: CreditEntry["kind"], party: string, type: CreditEntry["type"], amount: number, note?: string) =>
    credit.push({ id: `${SHOP_SAMPLE_PREFIX}c${credit.length}`, kind, party, date: today, type, amount, addedAt: at, ...(note ? { note } : {}) });
  c("customer", CUSTOMERS[0] as string, "given", 350, "50 tickets on credit");
  c("customer", CUSTOMERS[0] as string, "paid", 200);
  c("customer", CUSTOMERS[1] as string, "given", 140);
  c("customer", CUSTOMERS[2] as string, "given", 70);
  c("customer", CUSTOMERS[2] as string, "paid", 70);
  c("supplier", SUPPLIERS[0] as string, "paid", 1000, "Part payment");
  return { bundles, credit };
}
