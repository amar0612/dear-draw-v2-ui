import { SERIES_LETTERS } from "../app/release";
import { rng, WORLD_KM, type Pt } from "./geo";
import { codeForPerNumber, SLOT_LETTER, type DrawSlot, type StockBatch } from "./receipt";

/**
 * The synthetic demo world: a fictional district with made-up towns and shops.
 * No real place, shop, person or phone number is represented.
 */

export interface Shop {
  id: string;
  name: string;
  /** Display only; demo numbers are not real and are never dialled. */
  phone: string;
  loc: Pt;
  updatedMinutesAgo: number;
  batches: StockBatch[];
  own?: boolean;
}

export interface Town {
  name: string;
  loc: Pt;
  radius: number;
  shops: number;
}

export const TOWNS: Town[] = [
  { name: "Riverside", loc: { x: 22, y: 24 }, radius: 2.6, shops: 22 },
  { name: "Hillcrest", loc: { x: 44, y: 14 }, radius: 2, shops: 12 },
  { name: "Market Town", loc: { x: 38, y: 40 }, radius: 2.2, shops: 16 },
  { name: "Eastgate", loc: { x: 50, y: 50 }, radius: 1.6, shops: 8 },
  { name: "Westbrook", loc: { x: 10, y: 46 }, radius: 1.4, shops: 6 }
];

/** Where the demo puts the customer until they move themselves on the map. */
export const DEMO_HOME: Pt = { x: 24.5, y: 26 };

const NAME_A = ["Lucky", "Golden", "Star", "Sunrise", "New", "Royal", "Shree", "Jai", "Bharat", "Diamond", "Moon", "Fortune", "Classic", "Mega", "Silver", "Rainbow"];
const NAME_B = ["Lottery Centre", "Agency", "Ticket House", "Stores", "Corner", "Point", "Enterprise", "Traders"];

const PLANS: { per: number; count: number[] }[] = [
  { per: 5, count: [50] },
  { per: 10, count: [20, 30, 40] },
  { per: 30, count: [10] },
  { per: 50, count: [2, 5] },
  { per: 100, count: [1] },
  { per: 200, count: [1] }
];

function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)] as T;
}

export function makeBatches(r: () => number, date: string, slot: DrawSlot, n: number, idPrefix: string): StockBatch[] {
  const out: StockBatch[] = [];
  for (let i = 0; i < n; i++) {
    const plan = pick(r, PLANS);
    const count = pick(r, plan.count);
    const step = count >= 10 ? count : 1;
    const from = Math.floor((r() * 100000) / Math.max(step, 10)) * Math.max(step, 10) % (100000 - count);
    const numbers = Array.from({ length: count }, (_, k) => from + k);
    const sold = numbers.filter(() => r() < 0.2);
    out.push({
      id: `${idPrefix}-${slot}-${date}-${i}`,
      slot,
      code: `${SLOT_LETTER[slot]}${codeForPerNumber(plan.per)}`,
      perNumber: plan.per,
      drawDate: date,
      series: `${String(Math.floor(r() * 100)).padStart(2, "0")}${pick(r, SERIES_LETTERS)}`,
      from,
      to: from + count - 1,
      qty: count * plan.per,
      sold
    });
  }
  return out;
}

export function buildWorld(dates: string[], seed = 20261214): Shop[] {
  const r = rng(seed);
  const shops: Shop[] = [];
  const place = (loc: Pt) => {
    const i = shops.length;
    const id = `s${String(i + 1).padStart(3, "0")}`;
    const batches: StockBatch[] = [];
    for (const date of dates) for (const slot of ["1pm", "6pm", "8pm"] as const) batches.push(...makeBatches(r, date, slot, 1 + Math.floor(r() * 4), id));
    shops.push({
      id,
      name: `${pick(r, NAME_A)} ${pick(r, NAME_B)}`,
      phone: `Demo 00000 ${String(10000 + i).slice(1)}`,
      loc,
      updatedMinutesAgo: Math.floor(r() * 180),
      batches
    });
  };
  for (const t of TOWNS) {
    for (let i = 0; i < t.shops; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * t.radius;
      place({ x: t.loc.x + Math.cos(a) * d, y: t.loc.y + Math.sin(a) * d });
    }
  }
  // Village shops, scattered thinly across the district.
  for (let i = 0; i < 18; i++) place({ x: 3 + r() * (WORLD_KM - 6), y: 3 + r() * (WORLD_KM - 6) });
  return shops;
}
