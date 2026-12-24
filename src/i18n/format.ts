import { formatDrawDate, formatLocalTime, formatTime } from "../domain/time";
import { useLang, useT, type Key, type Lang, type T } from "./index";

/** Dates in the chosen language, always with the digits printed on tickets (0-9). */
const LOCALE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN-u-nu-latn", bn: "bn-IN-u-nu-latn" };

const TIERS: Record<string, Key> = { "1st prize": "r.tier1", consolation: "r.tierC", "2nd prize": "r.tier2", "3rd prize": "r.tier3", "4th prize": "r.tier4", "5th prize": "r.tier5" };

/** A prize name in the reader's language. One we don't know is shown exactly as the results service sent it. */
export function tierName(t: T, label: string): string {
  const key = TIERS[label.trim().toLowerCase()];
  return key ? t(key) : label;
}

export function useResultText() {
  const t = useT();
  const lang = useLang();
  const locale = LOCALE[lang];
  return {
    t,
    tier: (label: string) => (lang === "en" ? label : tierName(t, label)),
    date: (date: string, style?: "long" | "short") => formatDrawDate(date, style, locale),
    time: (iso: string, timeZone: string) => formatTime(iso, timeZone, locale),
    localTime: (hhmm: string) => formatLocalTime(hhmm, locale),
    /** One part of a date, such as its month name. */
    part: (date: string, style: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00Z`).toLocaleDateString(locale, { ...style, timeZone: "UTC" }),
    /** "December 2026" for "2026-12". */
    month: (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
    /** Short weekday, 0 = Sunday. Bengali short names are too long for a calendar column. */
    weekday: (day: number) => new Intl.DateTimeFormat(locale, { weekday: lang === "bn" ? "narrow" : "short", timeZone: "UTC" }).format(new Date(Date.UTC(2023, 0, 1 + day)))
  };
}
