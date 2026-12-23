import { SERIES_LETTERS } from "../app/release";
import { fromLngLat, rng, type Pt } from "./geo";
import { codeForPerNumber, SLOT_LETTER, type DrawSlot, type StockBatch } from "./receipt";

/**
 * The synthetic demo world: made-up shops placed around the real towns of
 * Cooch Behar district. Shop names, phone numbers and stock are invented; no
 * real shop or person is represented.
 */

export interface Shop {
  /** Store front theme. Basic when not set. */
  theme?: string;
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

// Towns of Cooch Behar district, in km from the demo area's corner (26.60 N, 88.70 E).
const at = (lat: number, lng: number): Pt => fromLngLat(lng, lat);
export const TOWNS: Town[] = [
  { name: "Cooch Behar", loc: at(26.324, 89.451), radius: 3, shops: 28 },
  { name: "Dinhata", loc: at(26.131, 89.466), radius: 1.8, shops: 12 },
  { name: "Tufanganj", loc: at(26.317, 89.672), radius: 1.6, shops: 10 },
  { name: "Mathabhanga", loc: at(26.341, 89.216), radius: 1.6, shops: 10 },
  { name: "Mekhliganj", loc: at(26.348, 88.92), radius: 1.3, shops: 7 },
  { name: "Haldibari", loc: at(26.333, 88.775), radius: 1.2, shops: 6 },
  { name: "Sitai", loc: at(26.075, 89.338), radius: 1, shops: 4 },
  { name: "Pundibari", loc: at(26.396, 89.387), radius: 1, shops: 5 }
];

/** Where "Turn on location" puts the customer in the demo: central Cooch Behar. */
export const DEMO_HOME: Pt = at(26.326, 89.447);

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

/** Demo shops wear every look, so customers can see how each theme appears. */
const DEMO_THEMES = ["diwali", "basic", "palace", "neon", "basic", "christmas"];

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
      theme: DEMO_THEMES[i % DEMO_THEMES.length] ?? "basic",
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
  // Village shops along the main roads between towns, which stay on the Indian side of the border.
  const LINKS: [number, number][] = [[0, 1], [0, 2], [0, 7], [7, 3], [0, 3], [1, 6]];
  for (let i = 0; i < 22; i++) {
    const [ia, ib] = LINKS[i % LINKS.length] ?? [0, 1];
    const a = TOWNS[ia]?.loc ?? DEMO_HOME;
    const b = TOWNS[ib]?.loc ?? DEMO_HOME;
    const t = 0.2 + r() * 0.6;
    place({ x: a.x + (b.x - a.x) * t + (r() - 0.5) * 2, y: a.y + (b.y - a.y) * t + (r() - 0.5) * 2 });
  }
  return shops;
}
