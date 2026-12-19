import type { Result } from "../api/types";
import { DEFAULT_PRICE, type LedgerEntry } from "./domain";

/**
 * Demo-only sample tickets built from published (synthetic) results, so
 * every kind of outcome shows up: 1st prize with consolation, consolation
 * only, 2nd to 5th prizes, no win and a draw still waiting. Shop names are
 * labelled as samples. Never used with real data.
 */
export const SAMPLE_PREFIX = "sample-";
export const SAMPLE_SHOPS = ["Sample: Maa Tara Stall", "Sample: Lucky Centre", "Sample: Star Agency", "Sample: Station Road Counter"];

const pad = (n: number, w: number) => String(n).padStart(w, "0");

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

const entriesOf = (r: Result, id: string) => r.tiers.find((t) => t.id === id)?.entries ?? [];

/** Makes sample entries for the given results; `waitingDraw` adds one set with no result yet. */
export function sampleEntries(results: Result[], waitingDraw: { date: string; drawDef: string } | null, seed = 7): LedgerEntry[] {
  const rand = rng(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
  const out: LedgerEntry[] = [];
  const at = new Date().toISOString();
  const add = (r: { draw_date: string; draw_id: string }, series: string, number: string, count: number) => {
    const drawDef = r.draw_id.split(":")[0] ?? "";
    out.push({
      id: `${SAMPLE_PREFIX}${out.length}-${r.draw_id}`, date: r.draw_date, drawDef, series, number, count, price: DEFAULT_PRICE,
      counter: pick(SAMPLE_SHOPS), addedAt: at, source: "manual"
    });
  };
  const randomSeries = () => `${pad(Math.floor(rand() * 99) + 1, 2)}${String.fromCharCode(65 + Math.floor(rand() * 26))}`;
  const losing = (r: Result) => {
    const taken = new Set(r.tiers.flatMap((t) => t.entries.map((e) => e.slice(-4))));
    for (;;) {
      const n = pad(Math.floor(rand() * 100000), 5);
      if (!taken.has(n.slice(-4))) return n;
    }
  };
  const sorted = [...results].sort((a, b) => a.draw_date.localeCompare(b.draw_date) || a.draw_id.localeCompare(b.draw_id));
  sorted.forEach((r, i) => {
    const [series = "", first = ""] = (entriesOf(r, "first")[0] ?? "").split(" ");
    // Two or three losing sets on every draw.
    for (let k = 0; k < 2 + (i % 2); k++) add(r, randomSeries(), losing(r), 5 + Math.floor(rand() * 20));
    // Then one kind of win, rotating through the tiers.
    switch (i % 7) {
      case 0: if (i === 7) add(r, series, first, 10); else add(r, randomSeries(), `${Math.floor(rand() * 10)}${pick(entriesOf(r, "fifth"))}`, 10); break;
      case 1: add(r, randomSeries(), `${Math.floor(rand() * 10)}${pick(entriesOf(r, "third"))}`, 5); break;
      case 2: add(r, randomSeries(), pick(entriesOf(r, "second")), 2); break;
      case 3: add(r, randomSeries(), `${Math.floor(rand() * 10)}${pick(entriesOf(r, "fourth"))}`, 8); break;
      case 4: add(r, randomSeries() === series ? "01A" : randomSeries(), first, 3); break;
      default: break;
    }
  });
  if (waitingDraw) out.push({ id: `${SAMPLE_PREFIX}waiting`, ...waitingDraw, series: "45C", number: "31415", count: 10, price: DEFAULT_PRICE, counter: SAMPLE_SHOPS[0] as string, addedAt: at, source: "manual" });
  return out;
}
