import type { Result } from "../api/types";

/**
 * Looks a typed number up on one published result sheet.
 *
 * An entry is split into an optional series ("67Z") and its number ("98148").
 * A sheet entry is a hit when the typed number ends with the entry's number
 * (so 98148 hits a 4-digit entry 8148 and a 5-digit entry 98148) and, when
 * both have a series, the series is the same. Entries that only share the
 * typed digits (the typed number is shorter, or the series differs) are
 * listed as "related", never as hits.
 *
 * This compares digits as printed. It does not apply any prize rules, so it
 * is a lookup on the sheet, not a ticket check.
 */

export const SHEET_QUERY_RE = /^(?:([0-9]{1,3}[A-Z]) ?)?(\d{4,6})$/;
/** How far either side of the typed number to look for nearby entries. */
export const NEAR_RANGE = 50;

export interface SheetHit {
  tierIndex: number;
  tierLabel: string;
  entry: string;
  /** True when the typed number is shorter than the entry and only its digits matched. */
  partial: boolean;
  /** "match" / "differs" when both have a series; null when it could not be compared. */
  series: "match" | "differs" | null;
}

export interface NearHit {
  tierIndex: number;
  tierLabel: string;
  entry: string;
  /** Entry minus the typed number, compared on the same number of digits. */
  diff: number;
}

export interface SheetSearch {
  series: string | null;
  number: string;
  hits: SheetHit[];
  /** Shares the typed digits but is not a hit: shorter query or a different series. */
  related: SheetHit[];
  near: NearHit[];
}

export function parseSheetQuery(raw: string): { series: string | null; number: string } | null {
  const m = SHEET_QUERY_RE.exec(raw.toUpperCase().replace(/\s+/g, " ").trim());
  if (!m || !m[2]) return null;
  return { series: m[1] ?? null, number: m[2] };
}

function split(entry: string): { series: string | null; number: string } | null {
  const m = /^(?:(\S+) )?(\d+)$/.exec(entry);
  return m && m[2] ? { series: m[1] ?? null, number: m[2] } : null;
}

export function searchSheet(result: Result, raw: string): SheetSearch | null {
  const q = parseSheetQuery(raw);
  if (!q) return null;
  const hits: SheetHit[] = [];
  const related: SheetHit[] = [];
  const near: NearHit[] = [];
  result.tiers.forEach((tier, tierIndex) => {
    for (const entry of tier.entries) {
      const e = split(entry);
      if (!e) continue;
      const k = Math.min(e.number.length, q.number.length);
      const diff = Number(e.number.slice(-k)) - Number(q.number.slice(-k));
      if (diff === 0) {
        const series = e.series && q.series ? (e.series === q.series ? "match" : "differs") : null;
        const hit: SheetHit = { tierIndex, tierLabel: tier.label, entry, partial: q.number.length < e.number.length, series };
        (hit.partial || series === "differs" ? related : hits).push(hit);
      } else if (Math.abs(diff) <= NEAR_RANGE) {
        near.push({ tierIndex, tierLabel: tier.label, entry, diff });
      }
    }
  });
  near.sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || a.tierIndex - b.tierIndex);
  return { ...q, hits, related, near };
}
