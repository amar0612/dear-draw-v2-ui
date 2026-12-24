import type { Result } from "../api/types";

/**
 * "Warmth" of a prize entry: how often its last four digits appeared in
 * earlier published results, weighted by the prize tier each time. Purely a
 * description of the past; it says nothing about future draws.
 *
 * Matching uses the last four digits of the entry's digits, so a 5th prize
 * 8148 links to a 2nd prize 98148 and a 1st prize 67Z 98148. Prize rules are
 * not applied: this is a record of appearances, not a ticket check.
 */

/** Last four digits of an entry, or null for an entry with fewer than four digits. */
export function endingKey(entry: string): string | null {
  const digits = entry.replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

export interface PastHit {
  result: Result;
  /** Index of the tier in result.tiers (0 is the headline tier). */
  tierIndex: number;
  tierLabel: string;
  /** The entry exactly as published in that result. */
  entry: string;
}

/** ending → hits, newest result first (the order results were given in). */
export interface HitIndex { get(ending: string): PastHit[] | undefined }

export function buildHitIndex(results: Result[]): HitIndex {
  const index = new Map<string, PastHit[]>();
  for (const result of results) {
    result.tiers.forEach((tier, tierIndex) => {
      for (const entry of tier.entries) {
        const key = endingKey(entry);
        if (key === null) continue;
        const list = index.get(key);
        const hit = { result, tierIndex, tierLabel: tier.label, entry };
        if (list) list.push(hit);
        else index.set(key, [hit]);
      }
    });
  }
  return index;
}

const pageIndexes = new WeakMap<Result[], HitIndex>();

/** One index over several pages. Each page is indexed once, so reading years of results never repeats work. */
export function indexPages(pages: Result[][]): HitIndex {
  const parts = pages.map((page) => {
    const held = pageIndexes.get(page) ?? buildHitIndex(page);
    pageIndexes.set(page, held);
    return held;
  });
  return { get: (ending) => parts.flatMap((p) => p.get(ending) ?? []) };
}

function sortKey(r: Result): string {
  return r.scheduled_at ?? `${r.draw_date}T23:59:59Z`;
}

/** Hits from results that come strictly before `current`, newest first. One hit per result and tier. */
export function pastHits(index: HitIndex, entry: string, current: Result): PastHit[] {
  const key = endingKey(entry);
  if (key === null) return [];
  const at = sortKey(current);
  const seen = new Set<string>();
  const out: PastHit[] = [];
  for (const h of index.get(key) ?? []) {
    if (h.result.draw_id === current.draw_id || sortKey(h.result) >= at) continue;
    const id = `${h.result.draw_id}|${h.tierIndex}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(h);
  }
  return out.sort((a, b) => (sortKey(a.result) < sortKey(b.result) ? 1 : sortKey(a.result) > sortKey(b.result) ? -1 : a.tierIndex - b.tierIndex));
}

/** Weight of one appearance: 5 for the headline tier down to 1 for the last tier. */
export function tierWeight(tierIndex: number, tierCount: number): number {
  if (tierCount <= 1) return 5;
  return 1 + 4 * (1 - Math.min(tierIndex, tierCount - 1) / (tierCount - 1));
}

export type WarmthLevel = 0 | 1 | 2 | 3 | 4;

export interface Warmth {
  level: WarmthLevel;
  score: number;
  /** Appeared in the headline (1st prize) tier before. */
  fire: boolean;
}

/**
 * Warm levels for one result sheet, by rank of score among its entries that
 * won before: top 10% → 4, next 15% → 3, next 30% → 2, the rest → 1; no
 * earlier win → 0. Ranking within the sheet keeps the colours meaningful
 * however much history there is (with years of results almost every number
 * has won something). Higher score is never cooler than a lower one.
 */
export function levelsByRank(scores: number[]): WarmthLevel[] {
  const positive = scores.filter((s) => s > 0).sort((a, b) => a - b);
  const n = positive.length;
  return scores.map((s) => {
    if (s <= 0) return 0;
    // Share of winning entries with a strictly lower score.
    let lo = 0;
    while (lo < n && (positive[lo] ?? Infinity) < s) lo++;
    const p = n <= 1 ? 1 : lo / (n - 1);
    return p >= 0.9 ? 4 : p >= 0.75 ? 3 : p >= 0.45 ? 2 : 1;
  });
}

export const WARMTH_THRESHOLDS = [2, 5, 9] as const;

export function warmthOf(hits: PastHit[]): Warmth {
  let score = 0;
  let fire = false;
  for (const h of hits) {
    score += tierWeight(h.tierIndex, h.result.tiers.length);
    if (h.tierIndex === 0) fire = true;
  }
  const level: WarmthLevel = score === 0 ? 0 : score <= WARMTH_THRESHOLDS[0] ? 1 : score <= WARMTH_THRESHOLDS[1] ? 2 : score <= WARMTH_THRESHOLDS[2] ? 3 : 4;
  return { level, score: Math.round(score * 10) / 10, fire };
}
