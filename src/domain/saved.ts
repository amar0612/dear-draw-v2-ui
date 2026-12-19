import type { DrawDefinition, Result } from "../api/types";
import { nextScheduled, PUBLICATION_WINDOW_MS, scheduledBetween, type ScheduledDraw } from "./schedule";
import { parseSheetQuery, searchSheet, type NearHit, type SheetHit } from "./sheetSearch";

/**
 * Saved numbers: kept on this device only, each for a short window, and
 * tallied against every result of the chosen draws scheduled in that window.
 * The tally uses the same digit comparison as the result search: no prize
 * rules are applied.
 */

export type DrawChoice = "both" | string;
export type DurationChoice = "next" | "1d" | "2d";

export const DURATIONS: { id: DurationChoice; label: string }[] = [
  { id: "next", label: "Next draw" },
  { id: "1d", label: "1 day" },
  { id: "2d", label: "2 days" }
];
export const DEFAULT_DURATION: DurationChoice = "2d";
export const SAVED_LIMIT = 20;
const DAY = 86400e3;
/** A saved number never lives longer than this from the moment it is saved. */
export const MAX_KEEP_MS = 2 * DAY;
export const STORE_NAME_MAX = 40;

export interface SavedNumber {
  id: string;
  /** Normalised: "8148" or "67Z 98148". */
  value: string;
  /** "both" or one draw definition id. */
  draws: DrawChoice;
  duration: DurationChoice;
  /** ISO instants. The countdown runs from savedAt; the number is deleted at until. */
  savedAt: string;
  until: string;
  /** Where the ticket was bought, if given. */
  store?: string;
  /** Draw ids already announced, so each result notifies once. */
  notified: string[];
}

export function normaliseSaved(raw: string): string | null {
  const q = parseSheetQuery(raw);
  return q ? (q.series ? `${q.series} ${q.number}` : q.number) : null;
}

export function chosenDefs(defs: DrawDefinition[], draws: DrawChoice): DrawDefinition[] {
  return draws === "both" ? defs : defs.filter((d) => d.id === draws);
}

/**
 * When the number is deleted. "1d"/"2d" count from now. "next" lasts until
 * the next chosen draw's result is normally out (draw + publication window).
 * Never more than MAX_KEEP_MS; null if no chosen draw is scheduled.
 */
export function windowEnd(now: Date, duration: DurationChoice, defs: DrawDefinition[]): Date | null {
  const cap = now.getTime() + MAX_KEEP_MS;
  if (duration !== "next") return new Date(Math.min(cap, now.getTime() + (duration === "1d" ? 1 : 2) * DAY));
  let best: ScheduledDraw | null = null;
  for (const d of defs) {
    const n = nextScheduled(d, now);
    if (n && (!best || n.at < best.at)) best = n;
  }
  return best && Date.parse(best.at) + PUBLICATION_WINDOW_MS <= cap ? new Date(Date.parse(best.at) + PUBLICATION_WINDOW_MS) : null;
}

/** Draws tallied: scheduled after saving, early enough for their result to be out before deletion. */
export function windowDraws(item: SavedNumber, defs: DrawDefinition[]): ScheduledDraw[] {
  const from = new Date(item.savedAt);
  const to = new Date(Date.parse(item.until) - PUBLICATION_WINDOW_MS);
  return chosenDefs(defs, item.draws)
    .flatMap((d) => scheduledBetween(d, from, to))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** The countdown ends, and the number is deleted, at `until`: never later than 48 hours after saving. */
export function deleteAt(item: SavedNumber): number {
  return Math.min(Date.parse(item.until), Date.parse(item.savedAt) + MAX_KEEP_MS);
}

/** Share of the countdown left, 1 → 0. */
export function remainingShare(item: SavedNumber, now: Date): number {
  const start = Date.parse(item.savedAt);
  const total = deleteAt(item) - start;
  return total > 0 ? Math.min(1, Math.max(0, (deleteAt(item) - now.getTime()) / total)) : 0;
}

export type TallyRow =
  | { kind: "waiting"; draw: ScheduledDraw }
  | { kind: "due"; draw: ScheduledDraw }
  | { kind: "hit"; draw: ScheduledDraw; result: Result; hits: SheetHit[] }
  | { kind: "miss"; draw: ScheduledDraw; result: Result; near: NearHit[] };

export function tally(item: SavedNumber, defs: DrawDefinition[], results: Map<string, Result>, now: Date): TallyRow[] {
  return windowDraws(item, defs).map((draw): TallyRow => {
    const result = results.get(draw.drawId);
    if (!result) return Date.parse(draw.at) > now.getTime() ? { kind: "waiting", draw } : { kind: "due", draw };
    const found = searchSheet(result, item.value);
    if (found && found.hits.length > 0) return { kind: "hit", draw, result, hits: found.hits };
    return { kind: "miss", draw, result, near: found?.near ?? [] };
  });
}

/** Rows with a result that has not been announced yet. */
export function unannounced(item: SavedNumber, rows: TallyRow[]): Extract<TallyRow, { result: Result }>[] {
  return rows.filter((r): r is Extract<TallyRow, { result: Result }> => (r.kind === "hit" || r.kind === "miss") && !item.notified.includes(r.result.draw_id));
}

export interface SavedAlert {
  title: string;
  body: string;
  url: string;
  tag: string;
  hits: number;
}

function label(item: SavedNumber): string {
  return item.store ? `${item.value} (${item.store})` : item.value;
}

/** One message per result, covering every saved number tallied against it. */
export function savedAlert(result: Result, rows: { item: SavedNumber; row: Extract<TallyRow, { result: Result }> }[], demo = false): SavedAlert {
  const hits = rows.filter((r) => r.row.kind === "hit").length;
  const parts = rows.map(({ item, row }) =>
    row.kind === "hit"
      ? `${label(item)}: HIT · ${row.hits.map((h) => h.tierLabel).join(", ")}`
      : `${label(item)}: not on this result${row.near.length ? ` (${row.near.length} within ±50)` : ""}`
  );
  const draw = result.draw_name.replace(/^Nagaland /, "");
  return {
    title: `${demo ? "Demo · " : ""}${draw}: ${hits ? `${hits} saved number${hits === 1 ? "" : "s"} hit` : "no saved number hit"}`,
    body: `${parts.join(" · ")}. ${result.verification === "verified" ? "Verified result." : "Provisional result, still being confirmed."}${demo ? " Synthetic data, not a real result." : ""}`,
    url: "/saved",
    tag: `saved-${result.draw_id}`,
    hits
  };
}
