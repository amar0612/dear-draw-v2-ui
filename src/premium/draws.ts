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

/** The slot whose draw comes soonest. */
export function nextSlot(now: number): DrawSlot {
  return [...SLOTS].sort((a, b) => drawInstant(nextDrawDate(a, now), a) - drawInstant(nextDrawDate(b, now), b))[0] ?? "1pm";
}
