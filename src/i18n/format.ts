/**
 * Locale formatting (docs/DESIGN_SYSTEM.md §7): Indian number and currency
 * formats, times in the draw's own time zone with an explicit zone label.
 */
const LOCALE = "en-IN";

const inr = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

export function formatINR(amount: number): string {
  return inr.format(amount);
}

export function formatCount(n: number): string {
  return integer.format(n);
}

/** "19 Dec 2026, 1:00 pm IST" for an ISO UTC instant shown in `timeZone`. */
export function formatDateTimeInZone(isoUtc: string, timeZone: string): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid instant: ${isoUtc}`);
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"
  }).format(date);
}

/** "1:00 pm IST" */
export function formatTimeInZone(isoUtc: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(isoUtc));
}

/** A calendar date ("2026-11-26", already local to the draw) as "26 Nov 2026", without time-zone shifts. */
export function formatCalendarDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) throw new RangeError(`Invalid calendar date: ${isoDate}`);
  const [, y, mo, d] = m;
  return new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(
    new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)))
  );
}
