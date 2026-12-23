import type { Result } from "../api/types";
import { round2 } from "../ledger/domain";
import { addDays, drawInstant, istDate, SLOTS } from "../premium/draws";
import type { DrawSlot, Sale, StockBatch } from "../premium/receipt";
import { drawIdOfBundle, numbersIn, pad5, refundOf, ticketsIn, type Bundle, type CreditEntry } from "./domain";
import type { ShopLedger } from "./store";

/**
 * Demo only: thirty days of a busy shop, built from the published (synthetic)
 * results. Three draws a day from two agencies, returns, kept tickets with and
 * without a prize, regular customers at their own prices, credit given and paid
 * back, and draws whose result never came. Every name says it is a sample.
 */
export const SHOP_SAMPLE_PREFIX = "sample-shop-";
export const DEMO_DAYS = 30;
const AGENCIES = [{ name: "Sample: Agency One", buy: 6.62, paid: "credit" }, { name: "Sample: Agency Two", buy: 6.5, paid: "now" }] as const;
const REGULARS = [
  { who: "Ravi (sample)", price: 7, credit: true }, { who: "Mina (sample)", price: 8, credit: false }, { who: "Tea stall (sample)", price: 7.5, credit: true },
  { who: "Bapi (sample)", price: 7.5, credit: false }, { who: "Hawker group (sample)", price: 6.9, credit: true }
] as const;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}
const entries = (r: Result, id: string) => r.tiers.find((t) => t.id === id)?.entries ?? [];

export interface DemoMonth extends ShopLedger { batches: StockBatch[] }

export function demoMonth(results: Result[], now: number, seed = 11): DemoMonth {
  const rand = rng(seed);
  const pick = (n: number) => Math.floor(rand() * n);
  const today = istDate(now);
  const byDraw = new Map(results.map((r) => [r.draw_id, r]));
  const bundles: Bundle[] = [];
  const batches: StockBatch[] = [];
  const credit: CreditEntry[] = [];
  const owed = new Map<string, number>();
  const iso = (ms: number) => new Date(ms).toISOString();
  const enter = (kind: CreditEntry["kind"], party: string, type: CreditEntry["type"], amount: number, at: number, note?: string) => {
    const id = `${SHOP_SAMPLE_PREFIX}c${credit.length}`;
    credit.push({ id, kind, party, type, amount: round2(amount), date: istDate(at), addedAt: iso(at), ...(note ? { note } : {}) });
    owed.set(`${kind}|${party}`, (owed.get(`${kind}|${party}`) ?? 0) + (type === "given" ? amount : -amount));
    return id;
  };

  let k = 0;
  let firstAsked = false;
  for (let day = -DEMO_DAYS + 1; day <= 1; day++) {
    const date = addDays(today, day);
    for (const slot of SLOTS) {
      const at = drawInstant(date, slot);
      const past = at <= now;
      if (!past && bundles.some((b) => drawInstant(b.date, b.slot) > now)) continue;
      const agency = AGENCIES[k % 2] ?? AGENCIES[0];
      const perNumber = k % 3 === 0 ? 10 : 5;
      const size = 20 + pick(3) * 10;
      const r = byDraw.get(drawIdOfBundle({ slot, date }));
      // Most bundles hold a winning number somewhere, from a different prize each time.
      let win: string | undefined = r ? entries(r, ["fifth", "third", "fifth", "fourth", "fifth", "second"][k % 6] ?? "fifth")[pick(5)] : undefined;
      if (r && !firstAsked && day > -4) { win = entries(r, "first")[0]?.split(" ")[1]; firstAsked = true; }
      const won = win ? Number(win.length === 4 ? `${pick(10)}${win}` : win) : pick(99_000);
      const from = Math.max(0, Math.min(99_950, won - pick(size)));
      const id = `${SHOP_SAMPLE_PREFIX}${k}`;
      const deskId = `${SHOP_SAMPLE_PREFIX}desk${k}`;
      const series = `${10 + pick(89)}${"ABCDEGHJKL"[pick(10)] ?? "A"}`;
      const b: Bundle = {
        id, deskId, date, slot, series, perNumber, from, to: from + size - 1, buyPrice: agency.buy, sellPrice: 7, supplier: agency.name, paid: agency.paid,
        unsold: {}, returned: {}, addedAt: iso(at - 20 * 3600e3)
      };
      const sales: Sale[] = [];
      const sold: number[] = [];
      if (past) {
        const back: Record<string, number> = {};
        const fate = k % 5;
        for (const n of numbersIn(b)) {
          const num = pad5(n);
          const roll = rand();
          // The winning number is sold, kept or returned in turn; others mostly sell.
          const goes = win && n === won ? (fate < 3 ? "sold" : fate === 3 ? "kept" : "back") : roll < 0.8 ? "sold" : roll < 0.93 ? "back" : "kept";
          if (goes === "sold") sold.push(n);
          else if (goes === "back") back[num] = perNumber;
          else b.unsold[num] = perNumber;
        }
        b.returned = back;
        if (Object.keys(back).length) b.returnedAt = iso(at - 2 * 3600e3);
        if (Object.keys(b.unsold).length) b.unsoldAt = iso(at);
        if (agency.paid === "now" && day < -3) b.refundReceived = true;
        // Two regulars take a few numbers each; the rest go one by one, without a name.
        const c1 = REGULARS[k % REGULARS.length] ?? REGULARS[0];
        const c2 = REGULARS[(k + 2) % REGULARS.length] ?? REGULARS[0];
        [c1, c2].forEach((c, i) => {
          const nums = sold.slice(i * 4, i * 4 + 3 + pick(2));
          if (!nums.length) return;
          const when = at - (5 - i) * 3600e3 - pick(3000) * 1000;
          const cr = c.credit && rand() < 0.6 ? enter("customer", c.who, "given", nums.length * perNumber * c.price, when, `${series}, ${nums.length * perNumber} tickets`) : undefined;
          for (const n of nums) sales.push({ n, who: c.who, at: when, price: c.price, ...(cr ? { credit: cr } : {}) });
        });
      }
      bundles.push(b);
      batches.push({ id: deskId, slot, code: `${{ "1pm": "M", "6pm": "D", "8pm": "E" }[slot as DrawSlot]}${perNumber}`, perNumber, drawDate: date, series, from, to: b.to, qty: ticketsIn(b), sold, sales, holds: [], ...(past ? { settled: true } : {}) });
      if (past && agency.paid === "credit") owed.set(`supplier|${agency.name}`, (owed.get(`supplier|${agency.name}`) ?? 0) + ticketsIn(b) * b.buyPrice - refundOf(b));
      k++;
    }
    // Once a week the credit customers pay most of what they owe, and the shop pays its agency.
    if (day < 0 && day % 7 === 0) {
      const at = drawInstant(date, "8pm") + 1800e3;
      for (const [who, amount] of [...owed]) {
        const [kind = "customer", party = ""] = who.split("|");
        const pays = Math.floor((amount * (kind === "supplier" ? 0.9 : 0.75)) / 10) * 10;
        if (pays > 0) enter(kind as CreditEntry["kind"], party, "paid", pays, at, "Weekly payment");
      }
    }
  }
  return { bundles, credit: credit.reverse(), batches };
}
