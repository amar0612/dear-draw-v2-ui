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
export type DurationChoice = "next" | "1d" | "2d" | "7d";

export const DURATIONS: { id: DurationChoice; label: string }[] = [
  { id: "next", label: "Next draw" },
  { id: "1d", label: "1 day" },
  { id: "2d", label: "2 days" },
  { id: "7d", label: "7 days" }
];
export const DEFAULT_DURATION: DurationChoice = "2d";
export const SAVED_LIMIT = 20;
const DAY = 86400e3;

export interface SavedNumber {
  id: string;
  /** Normalised: "8148" or "67Z 98148". */
  value: string;
  /** "both" or one draw definition id. */
  draws: DrawChoice;
  duration: DurationChoice;
  /** ISO instants. Draws scheduled after savedAt and up to until are tallied. */
  savedAt: string;
  until: string;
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

/** End of the tally window. "next" ends at the next chosen draw; null if none is scheduled. */
export function windowEnd(now: Date, duration: DurationChoice, defs: DrawDefinition[]): Date | null {
  if (duration !== "next") return new Date(now.getTime() + { "1d": 1, "2d": 2, "7d": 7 }[duration] * DAY);
  let best: ScheduledDraw | null = null;
  for (const d of defs) {
    const n = nextScheduled(d, now);
    if (n && (!best || n.at < best.at)) best = n;
  }
  return best ? new Date(best.at) : null;
}

export function windowDraws(item: SavedNumber, defs: DrawDefinition[]): ScheduledDraw[] {
  const from = new Date(item.savedAt);
  const to = new Date(item.until);
  return chosenDefs(defs, item.draws)
    .flatMap((d) => scheduledBetween(d, from, to))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * When the number is deleted: after the window ends and the last draw in it
 * has had its publication window, or as soon as every draw in it has a result.
 */
export function deleteAt(item: SavedNumber, defs: DrawDefinition[], results: Map<string, Result>): number {
  const draws = windowDraws(item, defs);
  const end = Date.parse(item.until);
  const last = draws[draws.length - 1];
  const grace = last ? Math.max(end, Date.parse(last.at) + PUBLICATION_WINDOW_MS) : end;
  if (last && draws.every((d) => results.has(d.drawId))) return Math.max(end, Date.parse(last.at));
  return grace;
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

/** One message per result, covering every saved number tallied against it. */
export function savedAlert(result: Result, rows: { item: SavedNumber; row: Extract<TallyRow, { result: Result }> }[], demo = false): SavedAlert {
  const hits = rows.filter((r) => r.row.kind === "hit").length;
  const parts = rows.map(({ item, row }) =>
    row.kind === "hit"
      ? `${item.value}: HIT · ${row.hits.map((h) => h.tierLabel).join(", ")}`
      : `${item.value}: not on this result${row.near.length ? ` (${row.near.length} within ±50)` : ""}`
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
