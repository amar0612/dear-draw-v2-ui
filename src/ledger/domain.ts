import type { DrawDefinition, Result } from "../api/types";
import { makeDrawId } from "../domain/drawId";
import { addDays, dayOfWeek, zonedToUtcIso } from "../domain/time";

/**
 * Customer ledger: ticket sets a person bought, kept on this device only.
 *
 * An entry is one ticket number bought as a set of `count` tickets (the same
 * number in different series). It is checked against the published result:
 * - 1st prize: series and 5-digit number match. One ticket of the set takes
 *   the 1st prize and every other ticket of the set the consolation prize.
 * - Consolation: the 1st-prize number in another series, for every ticket.
 * - 2nd prize: the full 5-digit number; 3rd to 5th: the last 4 digits; each
 *   paid once per ticket of the set.
 * A set wins at its highest tier only. Cost is count × price per ticket.
 *
 * Entries can be changed for 48 hours after their draw, then they are
 * locked (export only), and they are deleted 45 days after the draw.
 */

export const KEEP_DAYS = 45;
export const LOCK_HOURS = 48;
export const MAX_SET = 1000;
export const COUNTER_NAME_MAX = 40;
export const DEFAULT_PRICE = 7;

/** Fixed prize schedule (owner's prize tables, 19 and 23 Dec 2026), in rupees for one ticket. `seller` is what the shop that sold or held it gets. */
export const PRIZES = [
  { id: "first", label: "1st prize", amount: 10_000_000, seller: 500_000, rule: "Exact 5-digit number with matching serial and series" },
  { id: "consolation", label: "Consolation", amount: 1_000, seller: 500, rule: "Exact 1st prize number in any other serial or series" },
  { id: "second", label: "2nd prize", amount: 10_000, seller: 500, rule: "All 5 digits of a listed number" },
  { id: "third", label: "3rd prize", amount: 500, seller: 50, rule: "Last 4 digits of a listed number" },
  { id: "fourth", label: "4th prize", amount: 250, seller: 20, rule: "Last 4 digits of a listed number" },
  { id: "fifth", label: "5th prize", amount: 120, seller: 10, rule: "Last 4 digits of a listed number" }
] as const;
/** Income tax cut from a 1st prize before it is paid (section 194B). The others are paid in full. */
export const FIRST_PRIZE_TAX = 0.3;
export type TierId = (typeof PRIZES)[number]["id"];
const prize = (id: TierId) => PRIZES.find((p) => p.id === id) as (typeof PRIZES)[number];

export type DisputeReason = "not-counted" | "wrong-amount" | "wrong-ticket" | "other";
export const DISPUTE_REASONS: { id: DisputeReason; label: string }[] = [
  { id: "not-counted", label: "I won but the ledger does not show it" },
  { id: "wrong-amount", label: "The prize amount is wrong" },
  { id: "wrong-ticket", label: "The ticket details are wrong" },
  { id: "other", label: "Something else" }
];

export interface Dispute {
  reason: DisputeReason;
  note: string;
  /** ISO instant. */
  at: string;
}

export interface LedgerEntry {
  id: string;
  /** Draw date, YYYY-MM-DD in the draw's time zone. */
  date: string;
  /** Draw definition id, e.g. "nl-dear-8pm". */
  drawDef: string;
  /** Series prefix such as "67Z": the first series of the set. */
  series: string;
  /**
   * Every series of the set that is known, first one included, when tickets
   * were scanned or typed one by one. Absent when only the first is known.
   */
  serieses?: string[];
  /** 5-digit ticket number as printed. */
  number: string;
  /** Tickets in the set (same number). */
  count: number;
  /** Price paid per ticket, in rupees. */
  price: number;
  /** Ticket counter (shop). */
  counter: string;
  addedAt: string;
  editedAt?: string;
  /** "scan" when it came from a ticket QR. */
  source?: "scan" | "manual";
  dispute?: Dispute;
  /** When the person marked the prize as collected (ISO instant). */
  claimedAt?: string;
}

export const deleteOn = (e: Pick<LedgerEntry, "date">): string => addDays(e.date, KEEP_DAYS);
export const isExpired = (e: Pick<LedgerEntry, "date">, today: string): boolean => deleteOn(e) <= today;
export const drawIdOf = (e: Pick<LedgerEntry, "drawDef" | "date">): string => makeDrawId(e.drawDef, e.date);
export const ticketLabel = (e: Pick<LedgerEntry, "series" | "number">) => (e.series ? `${e.series} ${e.number}` : e.number);
/** The known series of a set, first one first. */
export const seriesOf = (e: Pick<LedgerEntry, "series" | "serieses">): string[] => (e.serieses?.length ? e.serieses : [e.series]);

/** Short description of the known series, e.g. "97A", "97A, 97B" or "97A – 97E (5)". */
export function seriesLabel(e: Pick<LedgerEntry, "series" | "serieses">): string {
  const list = seriesOf(e);
  if (list.length <= 3) return list.join(", ");
  return `${list[0]} – ${list[list.length - 1]} (${list.length})`;
}

type SetKey = Pick<LedgerEntry, "date" | "drawDef" | "number" | "price" | "counter">;

/**
 * Where a newly added ticket belongs:
 * - "duplicate": the same series and number are already in the ledger for that draw;
 * - an entry: a set with the same draw, number, price and shop that it joins;
 * - null: it starts a new set.
 */
export function matchSet(entries: LedgerEntry[], t: SetKey & Pick<LedgerEntry, "series">): LedgerEntry | "duplicate" | null {
  const same = entries.filter((e) => e.date === t.date && e.drawDef === t.drawDef && e.number === t.number);
  if (same.some((e) => seriesOf(e).includes(t.series))) return "duplicate";
  return same.find((e) => e.price === t.price && e.counter === t.counter) ?? null;
}

/** When the draw takes place: its scheduled time, or the end of the draw day if none is known. */
export function drawInstant(e: Pick<LedgerEntry, "date" | "drawDef">, defs: DrawDefinition[]): number {
  const def = defs.find((d) => d.id === e.drawDef);
  return Date.parse(zonedToUtcIso(e.date, def?.schedule?.local_time ?? "23:59", def?.time_zone ?? "Asia/Kolkata"));
}

export function lockAt(e: Pick<LedgerEntry, "date" | "drawDef">, defs: DrawDefinition[]): number {
  return drawInstant(e, defs) + LOCK_HOURS * 3600e3;
}

export const isLocked = (e: Pick<LedgerEntry, "date" | "drawDef">, defs: DrawDefinition[], now: number): boolean => now >= lockAt(e, defs);

export interface TicketWin {
  tierId: TierId;
  tierLabel: string;
  /** Tickets of the set paid at this tier. */
  tickets: number;
  each: number;
  amount: number;
}

export type EntryStatus = "waiting" | "won" | "lost";

export interface EntryOutcome {
  entry: LedgerEntry;
  cost: number;
  status: EntryStatus;
  wins: TicketWin[];
  won: number;
  net: number;
  provisional: boolean;
}

function split(entry: string): { series: string | null; number: string } | null {
  const m = /^(?:(\S+) )?(\d+)$/.exec(entry.trim());
  return m && m[2] ? { series: m[1] ?? null, number: m[2] } : null;
}

const tierEntries = (result: Result, id: string) => result.tiers.find((t) => t.id === id)?.entries ?? [];
const win = (id: TierId, tickets: number): TicketWin => ({ tierId: id, tierLabel: prize(id).label, tickets, each: prize(id).amount, amount: prize(id).amount * tickets });

/** The prizes a set wins on a result, highest tier first. */
export function prizesFor(e: Pick<LedgerEntry, "series" | "serieses" | "number" | "count">, result: Result): TicketWin[] {
  const firsts = tierEntries(result, "first").map(split).filter((x): x is { series: string | null; number: string } => !!x);
  const top = firsts.find((f) => f.number === e.number);
  if (top) {
    const exact = !!top.series && seriesOf(e).includes(top.series);
    return exact
      ? [win("first", 1), ...(e.count > 1 ? [win("consolation", e.count - 1)] : [])]
      : [win("consolation", e.count)];
  }
  if (tierEntries(result, "second").some((x) => split(x)?.number === e.number)) return [win("second", e.count)];
  const last4 = e.number.slice(-4);
  for (const id of ["third", "fourth", "fifth"] as const) {
    if (tierEntries(result, id).some((x) => (split(x)?.number ?? "").slice(-4) === last4)) return [win(id, e.count)];
  }
  return [];
}

export function outcome(e: LedgerEntry, result: Result | undefined): EntryOutcome {
  const cost = round2(e.count * e.price);
  if (!result) return { entry: e, cost, status: "waiting", wins: [], won: 0, net: -cost, provisional: false };
  const wins = prizesFor(e, result);
  const won = wins.reduce((s, w) => s + w.amount, 0);
  return { entry: e, cost, status: wins.length ? "won" : "lost", wins, won, net: round2(won - cost), provisional: result.verification !== "verified" };
}

export interface Totals {
  tickets: number;
  spent: number;
  won: number;
  net: number;
  winningTickets: number;
  waiting: number;
  provisional: boolean;
}

export function totals(rows: EntryOutcome[]): Totals {
  const t: Totals = { tickets: 0, spent: 0, won: 0, net: 0, winningTickets: 0, waiting: 0, provisional: false };
  for (const r of rows) {
    t.tickets += r.entry.count;
    t.spent += r.cost;
    t.won += r.won;
    t.winningTickets += r.wins.reduce((s, w) => s + w.tickets, 0);
    if (r.status === "waiting") t.waiting += 1;
    if (r.provisional && r.wins.length) t.provisional = true;
  }
  t.spent = round2(t.spent);
  t.won = round2(t.won);
  t.net = round2(t.won - t.spent);
  return t;
}

/** Calendar marker: profit, loss, or none for a day with nothing logged. */
export function dayMarker(rows: EntryOutcome[]): "profit" | "loss" | null {
  if (!rows.length) return null;
  return totals(rows).net > 0 ? "profit" : "loss";
}

export type Period = "day" | "week" | "month";

/** Inclusive [first, last] dates of the period containing `date`. Weeks run Monday to Sunday. */
export function periodRange(period: Period, date: string): [string, string] {
  if (period === "day") return [date, date];
  if (period === "week") {
    const first = addDays(date, -((dayOfWeek(date) + 6) % 7));
    return [first, addDays(first, 6)];
  }
  const first = `${date.slice(0, 7)}-01`;
  return [first, addDays(`${addDays(first, 32).slice(0, 7)}-01`, -1)];
}

export function datesIn(first: string, last: string): string[] {
  const out: string[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) out.push(d);
  return out;
}

export interface CounterTotals {
  counter: string;
  tickets: number;
  spent: number;
  won: number;
  net: number;
}

/** Per ticket counter, largest spend first. */
export function byCounter(rows: EntryOutcome[]): CounterTotals[] {
  const m = new Map<string, CounterTotals>();
  for (const r of rows) {
    const k = r.entry.counter || "Not recorded";
    const v = m.get(k) ?? { counter: k, tickets: 0, spent: 0, won: 0, net: 0 };
    v.tickets += r.entry.count;
    v.spent = round2(v.spent + r.cost);
    v.won = round2(v.won + r.won);
    v.net = round2(v.won - v.spent);
    m.set(k, v);
  }
  return [...m.values()].sort((a, b) => b.spent - a.spent || a.counter.localeCompare(b.counter));
}

function csvCell(v: string | number): string {
  const s = String(v);
  // Keep spreadsheet apps from running a text cell as a formula, then quote if needed.
  const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: EntryOutcome[], drawName: (id: string) => string): string {
  const head = ["Date", "Draw", "Series", "Number", "Tickets", "Price per ticket", "Cost", "Ticket counter", "Status", "Prizes", "Prize won", "Profit/loss", "Dispute", "Claimed"];
  const lines = rows.map((r) => [
    r.entry.date,
    drawName(r.entry.drawDef),
    seriesOf(r.entry).join(" "),
    r.entry.number,
    r.entry.count,
    r.entry.price,
    r.cost,
    r.entry.counter,
    r.status === "waiting" ? "Waiting for result" : r.status === "won" ? (r.provisional ? "Won (provisional result)" : "Won") : "No win",
    r.wins.map((w) => `${w.tierLabel} × ${w.tickets}`).join("; "),
    r.won,
    r.net,
    r.entry.dispute ? `${DISPUTE_REASONS.find((d) => d.id === r.entry.dispute?.reason)?.label ?? ""}${r.entry.dispute.note ? `: ${r.entry.dispute.note}` : ""}` : "",
    r.status === "won" ? (r.entry.claimedAt ? `Yes, ${r.entry.claimedAt.slice(0, 10)}` : "Not yet") : ""
  ]);
  const t = totals(rows);
  lines.push(["Total", "", "", "", t.tickets, "", t.spent, "", "", `${t.winningTickets} winning tickets`, t.won, t.net, "", ""]);
  return [head, ...lines].map((l) => l.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Hours after the draw before an unclaimed win is shown as a reminder. */
export const CLAIM_REMINDER_HOURS = 24;

/** Wins not yet marked as claimed whose draw was at least a day ago, oldest first. */
export function unclaimedWins(rows: EntryOutcome[], defs: DrawDefinition[], now: number): EntryOutcome[] {
  return rows
    .filter((r) => r.status === "won" && !r.entry.claimedAt && now >= drawInstant(r.entry, defs) + CLAIM_REMINDER_HOURS * 3600e3)
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date));
}

/** The price last paid at a shop, from the most recently added entry there. */
export function lastPriceAt(entries: LedgerEntry[], counter: string): number | null {
  const name = counter.trim().toLowerCase();
  if (!name) return null;
  const hit = entries.filter((e) => e.counter.toLowerCase() === name).sort((a, b) => b.addedAt.localeCompare(a.addedAt))[0];
  return hit ? hit.price : null;
}

/** The next scheduled draw after `now`: today's or, failing that, tomorrow's first. */
export function nextDraw(defs: DrawDefinition[], today: string, now: number): { def: DrawDefinition; date: string; at: number } | null {
  for (const date of [today, addDays(today, 1)]) {
    const next = defs
      .filter((d) => d.schedule)
      .map((d) => ({ def: d, date, at: drawInstant({ date, drawDef: d.id }, defs) }))
      .filter((x) => x.at > now)
      .sort((a, b) => a.at - b.at)[0];
    if (next) return next;
  }
  return null;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatRupees(n: number): string {
  return `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(round2(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export interface EntryInput {
  date: string;
  drawDef: string;
  series: string;
  number: string;
  count: string;
  price: string;
  counter: string;
}

/** Validates the ticket form; returns the entry fields or an error message. */
export function parseEntry(i: EntryInput): Pick<LedgerEntry, "date" | "drawDef" | "series" | "number" | "count" | "price" | "counter"> | string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) return "Choose the draw date.";
  if (!i.drawDef) return "Choose the draw time.";
  const series = i.series.toUpperCase().replace(/\s+/g, "");
  if (!/^\d{2}[A-Z]$/.test(series)) return "Series is two digits and a letter, like 67Z.";
  if (!/^\d{5}$/.test(i.number)) return "Ticket number is 5 digits.";
  const count = Number(i.count || "1");
  if (!Number.isInteger(count) || count < 1 || count > MAX_SET) return `Number of tickets: 1 to ${MAX_SET}.`;
  const price = Number(i.price);
  if (i.price.trim() === "" || !Number.isFinite(price) || price < 0 || price > 10_000) return "Enter the price per ticket, in rupees.";
  return { date: i.date, drawDef: i.drawDef, series, number: i.number, count, price: round2(price), counter: i.counter.trim().replace(/\s+/g, " ").slice(0, COUNTER_NAME_MAX) };
}

/**
 * Reads what it can from a ticket's QR text: series and number, draw date
 * and draw time. The exact layout of the ticket QR is not documented here,
 * so this looks for the usual shapes and leaves the rest for the person to
 * fill in; the form is always shown for checking before anything is saved.
 */
export function readTicketQr(text: string, defs: Pick<DrawDefinition, "id" | "schedule">[]): Partial<EntryInput> {
  const t = text.toUpperCase();
  const out: Partial<EntryInput> = {};
  // Nagaland Dear ticket QR, e.g. "NL DR SPARK 1PM 58 091226 TKT NO: 97A 76294":
  // state, game, weekly name, draw time, draw number, draw date DDMMYY, series and number.
  const nl = /\b(\d{1,2})\s*PM\s+\d+\s+(\d{2})(\d{2})(\d{2})\s+TKT\s*NO\s*:?\s*(\d{2}[A-Z])\s*(\d{5})\b/.exec(t);
  if (nl && nl[1] && nl[2] && nl[3] && nl[4] && nl[5] && nl[6]) {
    out.series = nl[5];
    out.number = nl[6];
    out.date = `20${nl[4]}-${nl[3]}-${nl[2]}`;
    const hh = String(Number(nl[1]) + (Number(nl[1]) < 12 ? 12 : 0));
    const def = defs.find((d) => d.schedule?.local_time.startsWith(`${hh}:`));
    if (def) out.drawDef = def.id;
    return out;
  }
  const tk = /(?:^|[^0-9A-Z])(\d{2})\s*-?\s*([A-Z])\s*[-/ ]?\s*(\d{5})(?![0-9])/.exec(t);
  if (tk && tk[1] && tk[2] && tk[3]) {
    out.series = `${tk[1]}${tk[2]}`;
    out.number = tk[3];
  } else {
    const n = /(?:^|[^0-9])(\d{5})(?![0-9])/.exec(t);
    if (n?.[1]) out.number = n[1];
    const s = /(?:^|[^0-9A-Z])(\d{2})-?([A-Z])(?![0-9A-Z])/.exec(t.replace(/\d{2}[./-]\d{2}[./-]\d{2,4}|20\d{2}-\d{2}-\d{2}/g, " "));
    if (s?.[1] && s[2]) out.series = `${s[1]}${s[2]}`;
  }
  const iso = /(20\d{2})-(\d{2})-(\d{2})/.exec(t);
  const dmy = /(?:^|[^0-9])(\d{2})[./-](\d{2})[./-](20\d{2}|\d{2})(?![0-9])/.exec(t);
  if (iso) out.date = `${iso[1]}-${iso[2]}-${iso[3]}`;
  else if (dmy && dmy[1] && dmy[2] && dmy[3]) out.date = `${dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const time = /(?:^|[^0-9])(1|6|8|13|18|20)\s*(?::00)?\s*(PM|HRS|H)?(?![0-9])/.exec(t.replace(/\d{2}[./-]\d{2}[./-]\d{2,4}|20\d{2}-\d{2}-\d{2}/g, " "));
  if (time?.[1] && (time[2] || ["13", "18", "20"].includes(time[1]))) {
    const hh = { "1": "13", "6": "18", "8": "20", "13": "13", "18": "18", "20": "20" }[time[1]];
    const def = defs.find((d) => d.schedule?.local_time.startsWith(`${hh}:`));
    if (def) out.drawDef = def.id;
  }
  return out;
}
