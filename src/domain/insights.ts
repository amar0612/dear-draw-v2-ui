import type { Result } from "../api/types";
import { tierMetals } from "./tierStyle";

// Descriptive statistics over published results only. Nothing here predicts,
// ranks the likelihood of, or recommends any number.

export interface EntryStat {
  entry: string;
  count: number;
  /** Tier labels the entry appeared under, in first-seen order. */
  tiers: string[];
  lastDate: string;
}

export function entryStats(results: Result[]): Map<string, EntryStat> {
  const m = new Map<string, EntryStat>();
  for (const r of results) {
    for (const t of r.tiers) {
      for (const e of t.entries) {
        const s = m.get(e);
        if (!s) m.set(e, { entry: e, count: 1, tiers: [t.label], lastDate: r.draw_date });
        else {
          s.count++;
          if (!s.tiers.includes(t.label)) s.tiers.push(t.label);
          if (r.draw_date > s.lastDate) s.lastDate = r.draw_date;
        }
      }
    }
  }
  return m;
}

const FOUR = /^[0-9]{4}$/;
const FIVE = /^[0-9]{5}$/;
export const isFourDigit = (e: string) => FOUR.test(e);
export const isFiveDigit = (e: string) => FIVE.test(e);

/** Most frequent entries matching `filter`; ties broken by most recent, then entry. */
export function topEntries(stats: Map<string, EntryStat>, filter: (e: string) => boolean, n: number): EntryStat[] {
  return [...stats.values()]
    .filter((s) => filter(s.entry) && s.count > 1)
    .sort((a, b) => b.count - a.count || (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : a.entry.localeCompare(b.entry)))
    .slice(0, n);
}

function entrySet(r: Result): Set<string> {
  return new Set(r.tiers.flatMap((t) => t.entries));
}

/** Results per definition, oldest first. */
function byDefinition(results: Result[]): Map<string, Result[]> {
  const m = new Map<string, Result[]>();
  for (const r of results) m.set(r.definition_id, [...(m.get(r.definition_id) ?? []), r]);
  for (const list of m.values()) list.sort((a, b) => (a.draw_date < b.draw_date ? -1 : 1));
  return m;
}

export interface Repeat {
  entry: string;
  drawName: string;
  previous: Result;
  current: Result;
}

/** Entries published in two consecutive published results of the same draw, newest first. */
export function consecutiveRepeats(results: Result[]): Repeat[] {
  const out: Repeat[] = [];
  for (const list of byDefinition(results).values()) {
    list.forEach((cur, i) => {
      const prev = list[i - 1];
      if (!prev) return;
      const prevSet = entrySet(prev);
      for (const e of entrySet(cur)) if (prevSet.has(e)) out.push({ entry: e, drawName: cur.draw_name, previous: prev, current: cur });
    });
  }
  return out.sort((a, b) => (a.current.draw_date < b.current.draw_date ? 1 : a.current.draw_date > b.current.draw_date ? -1 : a.entry.localeCompare(b.entry)));
}

export interface Streak {
  entry: string;
  drawName: string;
  length: number;
  from: string;
  to: string;
}

/** Longest runs of consecutive published results (same draw) containing the same entry. Runs of 2+ only. */
export function longestStreaks(results: Result[], n: number): Streak[] {
  const streaks: Streak[] = [];
  for (const list of byDefinition(results).values()) {
    const open = new Map<string, { length: number; from: string; to: string }>();
    for (const r of list) {
      const cur = entrySet(r);
      for (const [e, run] of open) {
        if (!cur.has(e)) {
          if (run.length > 1) streaks.push({ entry: e, drawName: r.draw_name, ...run });
          open.delete(e);
        }
      }
      for (const e of cur) {
        const run = open.get(e);
        if (run) {
          run.length++;
          run.to = r.draw_date;
        } else open.set(e, { length: 1, from: r.draw_date, to: r.draw_date });
      }
    }
    const name = list[0]?.draw_name ?? "";
    for (const [e, run] of open) if (run.length > 1) streaks.push({ entry: e, drawName: name, ...run });
  }
  return streaks.sort((a, b) => b.length - a.length || (a.to < b.to ? 1 : a.to > b.to ? -1 : a.entry.localeCompare(b.entry))).slice(0, n);
}

/**
 * How many published entries end in each digit, 0 to 9. A tier that only
 * repeats the headline's digits is left out so no number is counted twice.
 */
export function lastDigitCounts(results: Result[]): number[] {
  const counts = Array.from({ length: 10 }, () => 0);
  for (const r of results) {
    const metals = tierMetals(r);
    r.tiers.forEach((t, i) => {
      if (metals[i] === "echo") return;
      for (const e of t.entries) {
        const last = /[0-9]$/.exec(e);
        if (last) counts[Number(last[0])] = (counts[Number(last[0])] ?? 0) + 1;
      }
    });
  }
  return counts;
}

/** "Nagaland Dear 1 PM" as "1 PM", where the page already says which lottery it is. */
export const shortDraw = (name: string) => name.replace(/^(Nagaland|Sikkim) (Dear )?/, "");
