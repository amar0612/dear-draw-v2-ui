import type { Result } from "../api/types";
import { makeDrawId } from "../domain/drawId";
import { searchSheet } from "../domain/sheetSearch";
import { addDays, dayOfWeek } from "../domain/time";

/**
 * Customer ledger: tickets a person bought, kept on this device only and
 * deleted 45 days after their draw. Wins are found by comparing each ticket
 * with the published result (the same digit comparison as the result
 * search). Prize amounts come only from the person's own prize table: the
 * results service publishes no amounts, so none are assumed.
 */

export const KEEP_DAYS = 45;
export const MAX_TICKETS_PER_ENTRY = 200;
export const COUNTER_NAME_MAX = 40;

export interface LedgerEntry {
  id: string;
  /** Draw date, YYYY-MM-DD in the draw's time zone. */
  date: string;
  /** Draw definition id, e.g. "nl-dear-8pm". */
  drawDef: string;
  /** Series prefix such as "67Z", or "" when the ticket has none. */
  series: string;
  /** First ticket number, digits as printed (leading zeros kept). */
  from: string;
  /** Consecutive tickets starting at `from`. */
  count: number;
  /** Price paid per ticket, in rupees. */
  price: number;
  /** Ticket counter (shop) the tickets were bought from. */
  counter: string;
  /** ISO instant the entry was added. */
  addedAt: string;
}

/** Prize amount in rupees per result tier id ("first", "second", ...). */
export type PrizeTable = Record<string, number>;

export const deleteOn = (e: Pick<LedgerEntry, "date">): string => addDays(e.date, KEEP_DAYS);
export const isExpired = (e: Pick<LedgerEntry, "date">, today: string): boolean => deleteOn(e) <= today;

export function drawIdOf(e: LedgerEntry): string {
  return makeDrawId(e.drawDef, e.date);
}

/** Every ticket number of the entry, same width as `from`; stops at the width's end. */
export function ticketNumbers(e: Pick<LedgerEntry, "from" | "count">): string[] {
  const width = e.from.length;
  const start = Number(e.from);
  const max = 10 ** width - 1;
  const out: string[] = [];
  for (let i = 0; i < e.count && start + i <= max; i++) out.push(String(start + i).padStart(width, "0"));
  return out;
}

export function lastNumber(e: Pick<LedgerEntry, "from" | "count">): string {
  const all = ticketNumbers(e);
  return all[all.length - 1] ?? e.from;
}

export const ticketLabel = (series: string, n: string) => (series ? `${series} ${n}` : n);

export interface TicketWin {
  ticket: string;
  tierId: string;
  tierLabel: string;
  /** null when the prize table has no amount for this tier. */
  amount: number | null;
}

export type EntryStatus = "waiting" | "won" | "lost";

export interface EntryOutcome {
  entry: LedgerEntry;
  cost: number;
  status: EntryStatus;
  wins: TicketWin[];
  /** Sum of known prize amounts. */
  won: number;
  /** Wins whose tier has no amount set. */
  unpriced: number;
  provisional: boolean;
}

/**
 * Checks each ticket against the result. A ticket wins once, at its highest
 * tier (the first in the result's order), so overlapping tiers never count
 * twice. Series must match where both the ticket and the entry carry one.
 */
export function outcome(e: LedgerEntry, result: Result | undefined, prizes: PrizeTable): EntryOutcome {
  const tickets = ticketNumbers(e);
  const cost = round2(tickets.length * e.price);
  if (!result) return { entry: e, cost, status: "waiting", wins: [], won: 0, unpriced: 0, provisional: false };
  const wins: TicketWin[] = [];
  for (const n of tickets) {
    const label = ticketLabel(e.series, n);
    const found = searchSheet(result, label);
    const best = found?.hits.slice().sort((a, b) => a.tierIndex - b.tierIndex)[0];
    if (!best) continue;
    const tier = result.tiers[best.tierIndex];
    const id = tier?.id ?? String(best.tierIndex);
    const amount = typeof prizes[id] === "number" && Number.isFinite(prizes[id]) ? (prizes[id] as number) : null;
    wins.push({ ticket: label, tierId: id, tierLabel: best.tierLabel, amount });
  }
  const won = round2(wins.reduce((s, w) => s + (w.amount ?? 0), 0));
  return {
    entry: e,
    cost,
    status: wins.length ? "won" : "lost",
    wins,
    won,
    unpriced: wins.filter((w) => w.amount === null).length,
    provisional: result.verification !== "verified"
  };
}

export interface Totals {
  tickets: number;
  spent: number;
  won: number;
  net: number;
  winningTickets: number;
  waiting: number;
  unpriced: number;
  provisional: boolean;
}

export function totals(rows: EntryOutcome[]): Totals {
  const t: Totals = { tickets: 0, spent: 0, won: 0, net: 0, winningTickets: 0, waiting: 0, unpriced: 0, provisional: false };
  for (const r of rows) {
    t.tickets += ticketNumbers(r.entry).length;
    t.spent += r.cost;
    t.won += r.won;
    t.winningTickets += r.wins.length;
    t.unpriced += r.unpriced;
    if (r.status === "waiting") t.waiting += 1;
    if (r.provisional && r.wins.length) t.provisional = true;
  }
  t.spent = round2(t.spent);
  t.won = round2(t.won);
  t.net = round2(t.won - t.spent);
  return t;
}

export type Period = "day" | "week" | "month";

/** Inclusive [first, last] dates of the period containing `date`. Weeks run Monday to Sunday. */
export function periodRange(period: Period, date: string): [string, string] {
  if (period === "day") return [date, date];
  if (period === "week") {
    const back = (dayOfWeek(date) + 6) % 7;
    const first = addDays(date, -back);
    return [first, addDays(first, 6)];
  }
  const first = `${date.slice(0, 7)}-01`;
  const next = addDays(first, 32).slice(0, 7);
  return [first, addDays(`${next}-01`, -1)];
}

export function datesIn(first: string, last: string): string[] {
  const out: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Per counter: tickets, spent and won, largest spend first. */
export function byCounter(rows: EntryOutcome[]): { counter: string; tickets: number; spent: number; won: number }[] {
  const m = new Map<string, { counter: string; tickets: number; spent: number; won: number }>();
  for (const r of rows) {
    const k = r.entry.counter || "Not recorded";
    const v = m.get(k) ?? { counter: k, tickets: 0, spent: 0, won: 0 };
    v.tickets += ticketNumbers(r.entry).length;
    v.spent = round2(v.spent + r.cost);
    v.won = round2(v.won + r.won);
    m.set(k, v);
  }
  return [...m.values()].sort((a, b) => b.spent - a.spent || a.counter.localeCompare(b.counter));
}

function csvCell(v: string | number): string {
  const s = String(v);
  // Quote when needed, and keep spreadsheet apps from running a cell as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: EntryOutcome[], drawName: (id: string) => string): string {
  const head = ["Date", "Draw", "Series", "From", "To", "Tickets", "Price per ticket", "Cost", "Ticket counter", "Status", "Winning tickets", "Prize won", "Net"];
  const lines = rows.map((r) => [
    r.entry.date,
    drawName(r.entry.drawDef),
    r.entry.series,
    r.entry.from,
    lastNumber(r.entry),
    ticketNumbers(r.entry).length,
    r.entry.price,
    r.cost,
    r.entry.counter,
    r.status === "waiting" ? "Waiting for result" : r.status === "won" ? (r.provisional ? "Won (provisional result)" : "Won") : "No win",
    r.wins.map((w) => `${w.ticket} ${w.tierLabel}${w.amount === null ? " (amount not set)" : ""}`).join("; "),
    r.won,
    round2(r.won - r.cost)
  ]);
  const t = totals(rows);
  lines.push(["Total", "", "", "", "", t.tickets, "", t.spent, "", "", String(t.winningTickets), t.won, t.net]);
  return [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatRupees(n: number): string {
  const sign = n < 0 ? "−" : "";
  return `${sign}₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export interface EntryInput {
  date: string;
  drawDef: string;
  series: string;
  from: string;
  count: string;
  price: string;
  counter: string;
}

/** Validates the add-tickets form; returns the entry fields or an error message. */
export function parseEntry(i: EntryInput): Omit<LedgerEntry, "id" | "addedAt"> | string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) return "Choose the draw date.";
  if (!i.drawDef) return "Choose the draw.";
  const series = i.series.toUpperCase().replace(/\s+/g, "");
  if (series && !/^\d{1,3}[A-Z]$/.test(series)) return "Series looks like 67Z: digits then one letter. Leave it empty if the ticket has none.";
  if (!/^\d{4,6}$/.test(i.from)) return "Enter the first ticket number: 4 to 6 digits.";
  const count = Number(i.count || "1");
  if (!Number.isInteger(count) || count < 1 || count > MAX_TICKETS_PER_ENTRY) return `Number of tickets: 1 to ${MAX_TICKETS_PER_ENTRY}.`;
  if (Number(i.from) + count - 1 > 10 ** i.from.length - 1) return "That many tickets would run past the last number.";
  const price = Number(i.price);
  if (i.price.trim() === "" || !Number.isFinite(price) || price < 0 || price > 100000) return "Enter the price you paid per ticket, in rupees.";
  const counter = i.counter.trim().replace(/\s+/g, " ").slice(0, COUNTER_NAME_MAX);
  return { date: i.date, drawDef: i.drawDef, series, from: i.from, count, price: round2(price), counter };
}
