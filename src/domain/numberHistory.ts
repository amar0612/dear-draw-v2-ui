import type { Result } from "../api/types";
import { daysBetween } from "./time";

export const ENTRY_RE = /^[0-9A-Z ]{1,20}$/;

export interface EntryHit {
  result: Result;
  tierId: string;
  tierLabel: string;
  /** Index in result.tiers; 0 is the headline (1st prize) tier. */
  tierIndex: number;
  /** 1-based position, only for ordered tiers. */
  position: number | null;
  /** The entry as published (differs from the query when matching on last digits). */
  entry?: string;
}

/**
 * Where this exact entry string appears in published results, in the order
 * given (newest first). Exact match only: no prize rules (series, last
 * digits) are applied, so this is a record of appearances, not a ticket check.
 */
export function findEntryHits(results: Result[], entry: string): EntryHit[] {
  const hits: EntryHit[] = [];
  for (const r of results) {
    r.tiers.forEach((t, tierIndex) => {
      t.entries.forEach((e, i) => {
        if (e === entry) hits.push({ result: r, tierId: t.id, tierLabel: t.label, tierIndex, position: t.ordered ? i + 1 : null });
      });
    });
  }
  return hits;
}

/** Appearance count per tier label, most frequent first (ties keep first-seen order). */
export function countByTier(hits: EntryHit[]): { label: string; count: number }[] {
  const m = new Map<string, number>();
  for (const h of hits) m.set(h.tierLabel, (m.get(h.tierLabel) ?? 0) + 1);
  return [...m.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

/** Every entry whose last four digits are `ending`, newest result first. */
export function findEndingHits(results: Result[], ending: string): EntryHit[] {
  const hits: EntryHit[] = [];
  for (const r of results) {
    r.tiers.forEach((t, tierIndex) => {
      t.entries.forEach((e, i) => {
        const digits = e.replace(/\D/g, "");
        if (digits.length >= 4 && digits.slice(-4) === ending) hits.push({ result: r, tierId: t.id, tierLabel: t.label, tierIndex, position: t.ordered ? i + 1 : null, entry: e });
      });
    });
  }
  return hits;
}

export const ENDING_RE = /^\d{4}$/;

/** History page for every entry ending in these four digits. */
export function endingPath(ending: string): string {
  return `/numbers/${encodeURIComponent(ending)}?match=ending`;
}

export function numberPath(entry: string): string {
  return `/numbers/${encodeURIComponent(entry)}`;
}

/** Normalises what people type: upper case, single spaces, trimmed. */
export function normaliseEntry(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, " ").trim();
}

/** The gap before a hit: days since the previous (older) hit in the searched results. */
export type HitGap = { kind: "days"; days: number } | { kind: "same-draw" } | { kind: "first" };

/** For hits ordered newest first: how long each one came after the hit before it. */
export function hitGaps(hits: EntryHit[]): HitGap[] {
  return hits.map((h, i) => {
    const next = hits[i + 1];
    if (next && next.result.draw_id === h.result.draw_id) return { kind: "same-draw" };
    const older = hits.slice(i + 1).find((o) => o.result.draw_id !== h.result.draw_id);
    return older ? { kind: "days", days: daysBetween(older.result.draw_date, h.result.draw_date) } : { kind: "first" };
  });
}

export interface DueSummary {
  /** Days from the latest hit to `today`, or null with no hits. */
  sinceLast: number | null;
  longest: number | null;
  average: number | null;
}

export function dueSummary(hits: EntryHit[], today: string): DueSummary {
  const days = hitGaps(hits).flatMap((g) => (g.kind === "days" ? [g.days] : []));
  return {
    sinceLast: hits[0] ? Math.max(0, daysBetween(hits[0].result.draw_date, today)) : null,
    longest: days.length ? Math.max(...days) : null,
    average: days.length ? Math.round(days.reduce((a, b) => a + b, 0) / days.length) : null
  };
}

export function formatDays(n: number): string {
  return n === 0 ? "Same day" : n === 1 ? "1 day" : `${n} days`;
}
