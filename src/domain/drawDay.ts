/**
 * How a draw's date may be described. Mock fixtures are dated at a fixed
 * synthetic "today" (14 December 2026); that date must never be presented as
 * the real today, as "latest", or with a relative label. Only data from the
 * real API may be called "today" or "yesterday", and only when its draw date
 * equals the real calendar date in the draw's time zone.
 */
import type { DataOrigin } from "./results";

export type DrawDay =
  | { readonly kind: "today" | "yesterday" | "date"; readonly date: string }
  /** Synthetic data: always shown as an absolute, labelled fixture date. */
  | { readonly kind: "fixture"; readonly date: string };

/** The calendar date (YYYY-MM-DD) of `now` in `timeZone`. */
export function calendarDateInZone(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function previousDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function describeDrawDay(
  view: { readonly origin: DataOrigin; readonly drawDate: string; readonly timeZone: string },
  now: Date
): DrawDay {
  if (view.origin !== "api") return { kind: "fixture", date: view.drawDate };
  const today = calendarDateInZone(now, view.timeZone);
  if (view.drawDate === today) return { kind: "today", date: view.drawDate };
  if (view.drawDate === previousDate(today)) return { kind: "yesterday", date: view.drawDate };
  return { kind: "date", date: view.drawDate };
}

/**
 * Whether data may be called current: "latest", "live", "updated …", or
 * given a freshness stamp. Never for synthetic data.
 */
export function mayPresentAsCurrent(view: { readonly origin: DataOrigin }): boolean {
  return view.origin === "api";
}
