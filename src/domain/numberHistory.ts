import type { Result } from "../api/types";

export const ENTRY_RE = /^[0-9A-Z ]{1,20}$/;

export interface EntryHit {
  result: Result;
  tierId: string;
  tierLabel: string;
  /** 1-based position, only for ordered tiers. */
  position: number | null;
}

/**
 * Where this exact entry string appears in published results, in the order
 * given (newest first). Exact match only: no prize rules (series, last
 * digits) are applied, so this is a record of appearances, not a ticket check.
 */
export function findEntryHits(results: Result[], entry: string): EntryHit[] {
  const hits: EntryHit[] = [];
  for (const r of results) {
    for (const t of r.tiers) {
      t.entries.forEach((e, i) => {
        if (e === entry) hits.push({ result: r, tierId: t.id, tierLabel: t.label, position: t.ordered ? i + 1 : null });
      });
    }
  }
  return hits;
}

/** Appearance count per tier label, most frequent first (ties keep first-seen order). */
export function countByTier(hits: EntryHit[]): { label: string; count: number }[] {
  const m = new Map<string, number>();
  for (const h of hits) m.set(h.tierLabel, (m.get(h.tierLabel) ?? 0) + 1);
  return [...m.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

export function numberPath(entry: string): string {
  return `/numbers/${encodeURIComponent(entry)}`;
}

/** Normalises what people type: upper case, single spaces, trimmed. */
export function normaliseEntry(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, " ").trim();
}
