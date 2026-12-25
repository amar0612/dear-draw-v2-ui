/** The rules of the visitor counter, apart from Cloudflare so they can be tested. */
export interface Totals { visits: number; since: string | null; day: string; today: number; pings: number }
export interface Answer { now: number; visits: number; today: number; since: string | null; /** Seconds until this page may call again. 0: not again today. */ again: number }

export const EVERY_S = 180;
/** A page that has missed its next call by a minute has gone. */
export const GONE_MS = (EVERY_S + 60) * 1000;
/** The free plan's daily requests are shared with the results API, so the counter uses only a part of them. */
export const DAILY_PINGS = 30_000;
const MAX_OPEN = 20_000;
const SAVE_EVERY = 50;

const dayOf = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10); // India's date

export class Counter {
  private open = new Map<string, number>();
  private totals: Totals;
  private save: (t: Totals) => void;
  constructor(totals: Totals | null, save: (t: Totals) => void) {
    this.totals = totals ?? { visits: 0, since: null, day: "", today: 0, pings: 0 };
    this.save = save;
  }

  /** `first`: this browser's first page today. Page ids live in memory only and are never saved. */
  seen(id: string, first: boolean, at: number): Answer {
    const t = this.totals;
    if (t.day !== dayOf(at)) Object.assign(t, { day: dayOf(at), today: 0, pings: 0 });
    t.pings += 1;
    // A page already counted cannot add another visit.
    const visit = first && !this.open.has(id);
    if (visit) { t.visits += 1; t.today += 1; t.since ??= t.day; }
    this.tidy(at);
    if (this.open.has(id) || this.open.size < MAX_OPEN) this.open.set(id, at);
    if (visit || t.pings % SAVE_EVERY === 0) this.save({ ...t });
    return this.read(at, t.pings >= DAILY_PINGS ? 0 : EVERY_S);
  }

  read(at: number, again = EVERY_S): Answer {
    this.tidy(at);
    const { visits, since, day, today } = this.totals;
    return { now: this.open.size, visits, today: day === dayOf(at) ? today : 0, since, again };
  }

  private tidy(at: number) { for (const [k, v] of this.open) if (at - v > GONE_MS) this.open.delete(k); }
}
