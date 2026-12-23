/**
 * Reads the ticket rows of a lottery agency receipt.
 *
 * A row looks like:  1  M5  14/12  78G  54650-699  250  1655.00
 *   M5        lottery letter (draw) + set code: how many series of each number
 *             (5, 10, 30; 501 = 50, 502 = 100, 504 = 200 series)
 *   14/12     draw date (day/month)
 *   78G       series prefix
 *   54650-699 first number, then the last digits of the final number
 *   250       quantity = numbers x series (50 x 5 = 250)
 *
 * Only these rows are kept. Everything else on the receipt (agency, party
 * name, PAN, phone numbers) is ignored and never stored.
 */

export type DrawSlot = "1pm" | "6pm" | "8pm";

/** Assumed meaning of the lottery letters, pending confirmation by the owner. */
export const SLOT_BY_LETTER: Record<string, DrawSlot> = { M: "1pm", D: "6pm", E: "8pm" };
export const SLOT_LABEL: Record<DrawSlot, string> = { "1pm": "Dear 1 PM", "6pm": "Dear 6 PM", "8pm": "Dear 8 PM" };
export const SLOT_LETTER: Record<DrawSlot, string> = { "1pm": "M", "6pm": "D", "8pm": "E" };
export const SLOT_HOUR: Record<DrawSlot, number> = { "1pm": 13, "6pm": 18, "8pm": 20 };

/** Series held of each number, by the set code printed on agency receipts. */
const PER_NUMBER: Record<string, number> = { "5": 5, "10": 10, "30": 30, "501": 50, "502": 100, "504": 200 };
export const SERIES_COUNTS = [5, 10, 30, 50, 100, 200] as const;

export function perNumberFor(setCode: string): number | null {
  return PER_NUMBER[setCode] ?? null;
}

/** A number put aside for someone until the draw. */
export interface Hold { n: number; who?: string; at: number; /** Rupees for one ticket. */ price?: number }
/** One number sold: to whom, and for how much a ticket. Without a price it went at the usual selling price. `credit` is its entry in the credit book. */
export interface Sale { n: number; who?: string; at: number; price?: number; credit?: string }

/** How the seller bought these tickets. */
export interface Purchase { supplier: string; /** Rupees for one ticket; 0 when not known yet. */ price: number; paid: "now" | "credit" }

export interface StockBatch {
  id: string;
  slot: DrawSlot;
  /** e.g. "M5" as printed. */
  code: string;
  /** How many series of each number are held (5, 10, 30, 50, 100 or 200). */
  perNumber: number;
  /** YYYY-MM-DD */
  drawDate: string;
  /** e.g. "78G" */
  series: string;
  from: number;
  to: number;
  qty: number;
  /** Numbers in this batch the seller has marked as sold out. */
  sold: number[];
  /** Details of numbers in `sold`. One with no entry was sold to someone unknown. */
  sales?: Sale[];
  /** Numbers put aside. Customers do not see them as available. */
  holds?: Hold[];
  /** Numbers given back to the agency before the draw. */
  returned?: number[];
  buy?: Purchase;
  /** After the draw: written to the shop ledger, and how many were still on hold then. */
  settled?: boolean;
  lapsed?: number;
}

export interface ParsedRow {
  line: number;
  raw: string;
  /** Serial number printed at the start of the row, if readable. */
  sn: number | null;
  /** Amount printed at the end of the row in rupees, if readable. */
  amount: number | null;
  batch: StockBatch | null;
  issues: string[];
}

export interface ParsedReceipt {
  rows: ParsedRow[];
  /** Lines that looked like ticket rows but could not be read at all. */
  unreadable: string[];
}

/** Characters OCR commonly mistakes for digits inside number fields. */
export function digits(s: string): string {
  return s.replace(/[OQD]/g, "0").replace(/[IL|!]/g, "1").replace(/S/g, "5").replace(/B/g, "8").replace(/Z/g, "2").replace(/G/g, "6").replace(/A/g, "4");
}

/** The last character of a series is a letter; OCR sometimes reads it as a digit. */
const LETTER_FOR_DIGIT: Record<string, string> = { "6": "G", "8": "B", "4": "A", "5": "S", "2": "Z", "0": "D", "1": "I" };
/** Letters OCR may produce for the lottery letter M, D or E. */
const LOTTERY_LETTER: Record<string, string> = { M: "M", W: "M", N: "M", H: "M", D: "D", O: "D", P: "D", E: "E", F: "E", "£": "E", C: "E" };

export function expandTo(from: number, suffix: string): number {
  const k = suffix.length;
  if (k >= 5) return Number(suffix);
  const base = Math.floor(from / 10 ** k) * 10 ** k;
  return base + Number(suffix);
}

/** True when `read` is `printed` with one or two digits seen twice or added, such as 2240 for 240. */
function hasExtra(read: string, printed: string): boolean {
  if (read.length <= printed.length || read.length > printed.length + 2) return false;
  let k = 0;
  for (const c of read) if (c === printed[k]) k++;
  return k === printed.length;
}

export function batchCount(b: Pick<StockBatch, "from" | "to">): number {
  return b.to - b.from + 1;
}

/** The printed set code for a number of tickets per number. */
export function codeForPerNumber(n: number): string {
  if (n === 50) return "501";
  if (n === 100) return "502";
  if (n === 200) return "504";
  return String(n);
}

function pad2(n: number) { return String(n).padStart(2, "0"); }

const DATE_TOKEN = /^([0-9OI]{1,2})[/.-]([0-9OI]{1,2})$|^([0-9]{2})7([0-9]{2})$/;
const MAX_TEXT = 40_000;
const MAX_LINES = 400;
/** Agency rows cover at most 100 numbers; anything past this is a misread. */
export const MAX_RANGE = 1000;
const LOTTERY_TOKEN = /^[MWNHDOPEFC£][0-9OIBSZ]{1,4}$/;
const SERIES_TOKEN = /^([0-9A-Z]{2})([A-Z0-9])$/;
const TAIL = /^(?:[0-9OIBSZ](?=[0-9OIBSZ]{5}\s*[-–~]))?([0-9OIBSZ]{5})\s*[-–~]?\s*([0-9OIBSZ]{1,5})\s+([0-9OIBSZ]{1,5})(?:\s|$)/;

let counter = 0;
const newId = () => `b${Date.now().toString(36)}${(counter++).toString(36)}`;

/** The receipt's own year, from a "Date: dd/mm/yy" line, if present. */
function receiptYear(text: string): number | null {
  const m = /Date\s*[:.]?\s*\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*(\d{2,4})/i.exec(text);
  if (!m?.[1]) return null;
  const y = Number(m[1]);
  return y < 100 ? 2000 + y : y;
}

interface Draft {
  line: number;
  raw: string;
  letter: string | null;
  setRaw: string;
  day: number | null;
  month: number | null;
  series: string;
  from: number;
  toSuffix: string;
  qty: number;
  sn: number | null;
  amount: number | null;
}

/** "1655.00", "2648 00", "2648. 00" or "1324" after the quantity. Partial reads ("132:") are kept as read. */
function readAmount(rest: string): number | null {
  const m = /^\s*(\d{2,6})(?:\s*[.,]\s*|\s+)(\d{2})(?!\d)|^\s*(\d{2,6})(?![\d])/.exec(rest);
  if (!m) return null;
  if (m[1]) return Number(`${m[1]}.${m[2]}`);
  return Number(m[3]);
}

function readLine(raw: string, line: number): Draft | null {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9£/.\-–~ ]/g, " ").replace(/\s+/g, " ").trim();
  const tokens = clean.split(" ");
  const di = tokens.findIndex((t) => DATE_TOKEN.test(t));
  if (di < 1) return null;
  const dm = DATE_TOKEN.exec(tokens[di] ?? "");
  // A pen line down the paper can leave a stray mark between the lottery and the date.
  let li = di - 1;
  for (let k = di - 1; k >= Math.max(0, di - 3); k--) if (LOTTERY_TOKEN.test(tokens[k] ?? "")) { li = k; break; }
  const lottery = tokens[li] ?? "";
  const seriesTok = tokens[di + 1] ?? "";
  const sm = SERIES_TOKEN.exec(seriesTok);
  const tailText = tokens.slice(di + 2).join(" ");
  const tm = TAIL.exec(tailText);
  if (!dm || !sm || !tm) return null;
  const snTok = tokens[li - 1] ?? "";
  const sn = /^[0-9]{1,2}$/.test(snTok) ? Number(snTok) : null;
  // TAIL may consume the space after the quantity; step back to it.
  const amount = readAmount(tailText.slice(tm[0].length - (/\s$/.test(tm[0]) ? 1 : 0)));
  const first = lottery.charAt(0);
  const letter = LOTTERY_LETTER[first] ?? null;
  const setRaw = letter ? lottery.slice(1) : lottery.replace(/^[A-Z£]/, "");
  const dd = dm[1] ?? dm[3] ?? "";
  const mm = dm[2] ?? dm[4] ?? "";
  const serLast = sm[2] ?? "";
  return {
    line,
    raw: raw.trim(),
    letter,
    setRaw: letter ? setRaw : lottery.length >= 2 ? lottery.slice(1) : lottery,
    day: Number(digits(dd)) || null,
    month: Number(digits(mm)) || null,
    series: `${digits((sm[1] ?? "").replace(/J/g, "7").replace(/T/g, "7"))}${/[0-9]/.test(serLast) ? (LETTER_FOR_DIGIT[serLast] ?? serLast) : serLast}`,
    from: Number(digits(tm[1] ?? "")),
    toSuffix: digits(tm[2] ?? ""),
    qty: Number(digits(tm[3] ?? "")),
    sn,
    amount
  };
}

function mostCommon<T>(values: T[]): T | null {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: T | null = null;
  let n = 0;
  for (const [v, c] of counts) if (c > n) { best = v; n = c; }
  return best;
}

export function parseReceipt(text: string, fallbackYear = new Date().getFullYear()): ParsedReceipt {
  const year = receiptYear(text) ?? fallbackYear;
  const unreadable: string[] = [];
  const drafts: Draft[] = [];
  // Real receipts are far shorter; anything longer is cut, so made-up text cannot flood the phone.
  text.slice(0, MAX_TEXT).split(/\r?\n/).slice(0, MAX_LINES).forEach((raw, i) => {
    const d = readLine(raw, i + 1);
    if (d) drafts.push(d);
    else if (/\d{5}\s*[-–~]\s*\d/.test(raw)) unreadable.push(raw.trim());
  });

  const dates = drafts.filter((d) => d.day && d.month && d.day <= 31 && d.month <= 12).map((d) => `${d.day}/${d.month}`);
  const usualDate = mostCommon(dates);

  const rows: ParsedRow[] = drafts.map((d, i) => {
    const issues: string[] = [];
    let letter = d.letter;
    if (!letter) {
      // Use the nearest row's letter: agency receipts group rows by lottery.
      letter = drafts[i + 1]?.letter ?? drafts[i - 1]?.letter ?? "M";
      issues.push(`Draw letter unreadable, guessed ${letter}`);
    }
    const slot = SLOT_BY_LETTER[letter] ?? "1pm";

    let day = d.day;
    let month = d.month;
    if (!(day && month && day <= 31 && month <= 12)) {
      const [ud, um] = (usualDate ?? "").split("/");
      day = Number(ud) || 1;
      month = Number(um) || 1;
      // One receipt is normally for one day, so a date several other rows agree on needs no check.
      if (dates.filter((x) => x === usualDate).length < 3) issues.push("Draw date unreadable, used the receipt's usual date");
    }

    const from = d.from;
    let to = expandTo(from, d.toSuffix);
    let count = to >= from ? to - from + 1 : 0;

    // Agency rows cover at most 100 numbers. A longer range means the end was
    // misread: rebuild it from the quantity and the set when they agree.
    const set = digits(d.setRaw);
    // The set may have an extra digit too: 100 for 10.
    const readPer = perNumberFor(set) ?? perNumberFor(Object.keys(PER_NUMBER).find((c) => c.length > 1 && hasExtra(set, c)) ?? "");
    if ((!count || count > 100) && readPer && d.qty % readPer === 0 && d.qty / readPer <= 100) {
      count = d.qty / readPer;
      to = from + count - 1;
      // An extra digit in the end is settled when the set and the quantity both agree with it.
      if (!hasExtra(d.toSuffix, String(to).padStart(5, "0").slice(-3))) issues.push("Range end unreadable, worked out from the quantity");
    } else if (!count) {
      issues.push("Range end is before its start");
    }

    if (!/^\d{2}[A-Z]$/.test(d.series)) issues.push(`Series ${d.series} unreadable: type it in`);

    let setCode = digits(d.setRaw);
    let perNumber = perNumberFor(setCode);
    const fromQty = count && d.qty % count === 0 ? d.qty / count : null;
    if (fromQty && perNumber !== fromQty && perNumberFor(codeForPerNumber(fromQty)) === fromQty) {
      // The quantity is printed clearly more often than the set code.
      const read = `${letter}${setCode}`;
      const misread = perNumber === null && setCode.length > 1 && [...codeForPerNumber(fromQty)].filter((c, k) => setCode[k] !== c).length <= 1;
      setCode = codeForPerNumber(fromQty);
      perNumber = fromQty;
      // No such set exists and only one digit is off: the quantity settles it.
      if (!misread) issues.push(`Set read as ${read}, corrected to ${letter}${setCode} from the quantity`);
    } else if (!perNumber) {
      issues.push(`Unknown set ${letter}${setCode}: choose how many tickets of each number`);
    } else if (count && d.qty !== count * perNumber) {
      issues.push(`Quantity ${d.qty} does not match ${count} numbers × ${perNumber} of each`);
    }

    return {
      line: d.line,
      raw: d.raw,
      sn: d.sn,
      amount: d.amount,
      issues,
      batch: {
        id: newId(),
        slot,
        code: `${letter}${setCode}`,
        perNumber: perNumber ?? fromQty ?? 0,
        drawDate: `${year}-${pad2(month)}-${pad2(day)}`,
        series: d.series,
        from,
        to,
        qty: d.qty,
        sold: []
      }
    };
  });
  // Rows of the same set usually share a series. When the digits match another
  // row but the letter differs, the letter may be misread: ask for a check.
  for (const row of rows) {
    const b = row.batch;
    if (!b) continue;
    const twin = rows.find((o) => o.batch && o !== row && o.batch.code === b.code && o.batch.series.slice(0, 2) === b.series.slice(0, 2) && o.batch.series !== b.series);
    if (twin?.batch) row.issues.push(`Series ${b.series} differs from ${twin.batch.series} on another ${b.code} row: check the letter`);
  }
  return { rows, unreadable };
}

/** Joins two readings of one photo. A row is taken as sure only when both agree; else the seller is asked. */
export function mergeReads(a: ParsedReceipt, b: ParsedReceipt): ParsedReceipt {
  if (!a.rows.length || !b.rows.length) return a.rows.length ? a : b;
  const [main, other] = b.rows.length > a.rows.length ? [b, a] : [a, b];
  const pool = new Set(other.rows);
  const partner = (r: ParsedRow, i: number): ParsedRow | null => {
    const near = [...pool].filter((o) => o.batch && r.batch && Math.abs(other.rows.indexOf(o) - i) <= 3);
    const found = near.find((o) => o.batch?.from === r.batch?.from) ?? near.find((o) => r.sn !== null && o.sn === r.sn) ?? near.find((o) => o.batch?.series === r.batch?.series && o.batch?.code === r.batch?.code);
    if (found) pool.delete(found);
    return found ?? null;
  };
  const text = (x: StockBatch) => `${x.series} ${String(x.from).padStart(5, "0")}-${String(x.to).padStart(5, "0").slice(-3)}, ${x.perNumber} of each, ${SLOT_LABEL[x.slot]}`;
  const rows = main.rows.map((r, i): ParsedRow => {
    const o = partner(r, i);
    if (!o?.batch || !r.batch) return o || r.issues.length ? r : { ...r, issues: ["Read clearly only once"] };
    if (text(o.batch) === text(r.batch) && o.batch.drawDate === r.batch.drawDate) return r.issues.length <= o.issues.length ? r : o;
    if (r.issues.length && !o.issues.length) return o;
    if (o.issues.length && !r.issues.length) return r;
    return { ...r, issues: [...r.issues, `Could also be ${text(o.batch)}`] };
  });
  // A row only one reading saw is put back in its place, for the seller to check.
  for (const o of pool) {
    if (!o.batch || o.sn === null || rows.some((r) => r.sn === o.sn || r.batch?.from === o.batch?.from)) continue;
    const next = rows.findIndex((r) => r.sn !== null && r.sn > (o.sn as number));
    rows.splice(next < 0 ? rows.length : next, 0, { ...o, issues: o.issues.length ? o.issues : ["Read clearly only once"] });
  }
  return { rows, unreadable: main.unreadable.length <= other.unreadable.length ? main.unreadable : other.unreadable };
}

/** Serial numbers printed on the paper that no row was read for. */
export function missingRows(rows: ParsedRow[]): number[] {
  const seen = rows.map((r) => r.sn);
  const known = new Set(seen);
  const out = new Set<number>();
  seen.forEach((sn, i) => {
    const before = seen[i - 1];
    if (typeof sn !== "number" || typeof before !== "number" || sn - before < 2 || sn - before > 4) return;
    for (let n = before + 1; n < sn; n++) if (!known.has(n)) out.add(n);
  });
  return [...out];
}

/** A synthetic receipt for the demo, dated for the next draw of each lottery. Every value is made up. */
export function sampleReceipt(dateFor: (slot: DrawSlot) => string): string {
  const d = (slot: DrawSlot) => {
    const [, m = "01", day = "01"] = dateFor(slot).split("-");
    return `${day}/${m}`;
  };
  // Dated on the earliest draw in it, so no row comes before the receipt whatever the time of day.
  const first = (["1pm", "6pm", "8pm"] as const).map(dateFor).sort()[0] ?? dateFor("1pm");
  const year = first.slice(2, 4);
  const [, m1 = "01", d1 = "01"] = first.split("-");
  return `DEMO LOTTERY AGENCY (SYNTHETIC)
Party: DEMO SELLER        Date:${d1}/${m1}/${year}
SN Lottery DDate <- Ticket No -> Qty Amount
1  M5    ${d("1pm")}  31C  12100-149  250  1655.00
2  M10   ${d("1pm")}  46A  27300-339  400  2648.00
3  M30   ${d("1pm")}  58A  40110-119  300  1986.00
4  M501  ${d("1pm")}  22A  61240-244  250  1655.00
5  D5    ${d("6pm")}  64G  33450-499  250  1655.00
6  D10   ${d("6pm")}  71A  52600-629  300  1986.00
7  D502  ${d("6pm")}  19A  74321-321  100   662.00
8  E5    ${d("8pm")}  37G  81200-249  250  1655.00
9  E10   ${d("8pm")}  53A  45510-549  400  2648.00
10 E504  ${d("8pm")}  88A  90876-876  200  1324.00
Rate : 6.6200            Total     2700   17874.00`;
}
