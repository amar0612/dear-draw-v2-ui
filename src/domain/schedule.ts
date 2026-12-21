import type { DrawDefinition } from "../api/types";
import { makeDrawId } from "./drawId";
import { addDays, dayOfWeek, todayIn, zonedToUtcIso } from "./time";

export interface ScheduledDraw {
  definition: DrawDefinition;
  drawId: string;
  date: string;
  /** UTC instant, "...Z". */
  at: string;
}

/**
 * Scheduled draw instants derived only from the schedule the API reports
 * (local_time, days_of_week, effective_from, time_zone). This says when a
 * draw is due, never what its result is or whether it has one.
 */
function scan(def: DrawDefinition, now: Date, direction: 1 | -1): ScheduledDraw | null {
  const s = def.schedule;
  if (!s || def.status !== "active") return null;
  const today = todayIn(def.time_zone, now);
  for (let i = 0; i <= 8; i++) {
    const date = addDays(today, i * direction);
    if (date < s.effective_from || !s.days_of_week.includes(dayOfWeek(date))) continue;
    const at = zonedToUtcIso(date, s.local_time, def.time_zone);
    const t = Date.parse(at);
    if (direction === 1 ? t > now.getTime() : t <= now.getTime()) return { definition: def, drawId: makeDrawId(def.id, date), date, at };
  }
  return null;
}

export const nextScheduled = (def: DrawDefinition, now: Date) => scan(def, now, 1);
export const previousScheduled = (def: DrawDefinition, now: Date) => scan(def, now, -1);

/**
 * The date a draw tab opens on: the most recent scheduled draw whose time has
 * passed (today once today's draw time is reached, otherwise usually yesterday).
 */
export function defaultDrawDate(def: DrawDefinition, now: Date): string {
  return previousScheduled(def, now)?.date ?? addDays(todayIn(def.time_zone, now), -1);
}

/** Every scheduled draw of `def` with from < at <= to, oldest first. */
export function scheduledBetween(def: DrawDefinition, from: Date, to: Date): ScheduledDraw[] {
  const s = def.schedule;
  if (!s || def.status !== "active" || to <= from) return [];
  const out: ScheduledDraw[] = [];
  const last = todayIn(def.time_zone, to);
  for (let date = addDays(todayIn(def.time_zone, from), -1); date <= last; date = addDays(date, 1)) {
    if (date < s.effective_from || !s.days_of_week.includes(dayOfWeek(date))) continue;
    const at = zonedToUtcIso(date, s.local_time, def.time_zone);
    const t = Date.parse(at);
    if (t > from.getTime() && t <= to.getTime()) out.push({ definition: def, drawId: makeDrawId(def.id, date), date, at });
  }
  return out;
}

/** The soonest upcoming draw across definitions. */
export function soonest(defs: DrawDefinition[], now: Date): ScheduledDraw | null {
  let best: ScheduledDraw | null = null;
  for (const d of defs) {
    const n = nextScheduled(d, now);
    if (n && (!best || Date.parse(n.at) < Date.parse(best.at))) best = n;
  }
  return best;
}

/** Results normally appear within this window after the scheduled time; the UI polls during it. */
export const PUBLICATION_WINDOW_MS = 3 * 60 * 60 * 1000;

export function splitDuration(ms: number): { h: string; m: string; s: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return { h: pad(Math.floor(total / 3600)), m: pad(Math.floor((total % 3600) / 60)), s: pad(total % 60) };
}
