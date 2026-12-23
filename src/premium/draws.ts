import { SLOT_HOUR, type DrawSlot } from "./receipt";

export const SLOTS: DrawSlot[] = ["1pm", "6pm", "8pm"];

/** YYYY-MM-DD in India time. */
export function istDate(ms: number): string {
  return new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function drawInstant(date: string, slot: DrawSlot): number {
  return Date.parse(`${date}T${String(SLOT_HOUR[slot]).padStart(2, "0")}:00:00+05:30`);
}

/** The next draw of this slot that has not happened yet. */
export function nextDrawDate(slot: DrawSlot, now: number): string {
  const today = istDate(now);
  return drawInstant(today, slot) > now ? today : addDays(today, 1);
}

/** "in 1 h 20 min", for a draw still to come. */
export function untilDraw(ms: number): string {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  if (m >= 1440) { const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); return `in ${d} ${d === 1 ? "day" : "days"}${h ? ` ${h} h` : ""}`; }
  return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
}

/** The slot whose draw comes soonest. */
export function nextSlot(now: number): DrawSlot {
  return [...SLOTS].sort((a, b) => drawInstant(nextDrawDate(a, now), a) - drawInstant(nextDrawDate(b, now), b))[0] ?? "1pm";
}
