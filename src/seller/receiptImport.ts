/**
 * Turns an agency receipt (read on the phone) into Shop ledger bundles, and
 * checks it before the seller confirms.
 *
 * Kept from the receipt: agency name (as supplier), receipt date, DC number,
 * rate, and the ticket rows. Party name, PAN, phone and other numbers on the
 * receipt are never kept.
 */
import { parseReceipt, perNumberFor, codeForPerNumber, type ParsedRow } from "../premium/receipt";
import type { Bundle, BundleInput } from "./domain";
import { parseBundle, pad5 } from "./domain";
import type { DrawSlot } from "../premium/receipt";

export interface ReceiptMeta {
  agency: string | null;
  /** YYYY-MM-DD */
  date: string | null;
  dcNo: string | null;
  /** Rupees per ticket, from the "Rate" line. */
  rate: number | null;
  totalQty: number | null;
  totalAmount: number | null;
}

export interface ReviewRow {
  key: string;
  sn: number;
  /** True when the serial number was not printed legibly and was worked out from its neighbours. */
  snGuessed: boolean;
  slot: DrawSlot;
  date: string;
  series: string;
  perNumber: number;
  from: number;
  to: number;
  qty: number;
  /** Amount as read from the receipt (may be cut off or misread). */
  amountRead: number | null;
  /** Problems found while reading this row. */
  notes: string[];
}

export type CheckLevel = "ok" | "warn" | "error";
export interface Check {
  id: string;
  level: CheckLevel;
  text: string;
}

const LETTER: Record<DrawSlot, string> = { "1pm": "M", "6pm": "D", "8pm": "E" };

export function rowCode(r: Pick<ReviewRow, "slot" | "perNumber">): string {
  return `${LETTER[r.slot]}${codeForPerNumber(r.perNumber)}`;
}

export function rowNumbers(r: Pick<ReviewRow, "from" | "to">): number {
  return r.to >= r.from ? r.to - r.from + 1 : 0;
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** "6 6200", "6.6200", "6.62" → 6.62 */
function readRate(text: string): number | null {
  const m = /Rate\D{0,6}(\d{1,3})\s*[.,\s]\s*(\d{2,4})(?!\d)/i.exec(text);
  if (!m) return null;
  const v = Number(`${m[1]}.${m[2]}`);
  return v > 0 && v < 1000 ? Math.round(v * 10000) / 10000 : null;
}

export function readReceiptMeta(text: string): ReceiptMeta {
  const lines = text.split(/\r?\n/);
  const agencyLine = lines.find((l) => /AGEN[CG]Y|LOTT?E?RY/i.test(l) && !/^\s*For\b/i.test(l.replace(/^[^A-Za-z]+/, "")));
  const agency = agencyLine
    ? agencyLine.replace(/[^A-Za-z0-9 .&'()-]/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?![A-Z0-9&.'-]+\s)\S+\s+)+(?=[A-Z])/, "").replace(/AGENGY/i, "AGENCY").slice(0, 40) || null
    : null;
  const dm = /Date\s*[:.]?\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/i.exec(text);
  let date: string | null = null;
  if (dm) {
    const y = Number(dm[3]);
    const d = Number(dm[1]);
    const mo = Number(dm[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) date = `${y < 100 ? 2000 + y : y}-${pad2(mo)}-${pad2(d)}`;
  }
  const dc = /\b[DP][CO0]\s*N[O0]\s*[-:.]?\s*(\d{2,8})/i.exec(text);
  const tm = /Total\s+(\d{2,6})\s+(\d{2,7})[.,](\d{2})(?!\d)/i.exec(text);
  return {
    agency,
    date,
    dcNo: dc?.[1] ?? null,
    rate: readRate(text),
    totalQty: tm ? Number(tm[1]) : null,
    totalAmount: tm ? Number(`${tm[2]}.${tm[3]}`) : null
  };
}

/** Draw date for a row: receipts print day/month only, so pick the year that puts it nearest the receipt date. */
function fixYear(drawDate: string, receiptDate: string | null): string {
  if (!receiptDate) return drawDate;
  const [, m, d] = drawDate.split("-");
  const ry = Number(receiptDate.slice(0, 4));
  const cands = [ry - 1, ry, ry + 1].map((y) => `${y}-${m}-${d}`);
  const t = Date.parse(receiptDate);
  return cands.reduce((a, b) => (Math.abs(Date.parse(b) - t) < Math.abs(Date.parse(a) - t) ? b : a));
}

export function toReviewRows(rows: ParsedRow[], meta: ReceiptMeta): ReviewRow[] {
  const out: ReviewRow[] = [];
  let prev = 0;
  rows.forEach((r, i) => {
    const b = r.batch;
    if (!b) return;
    // A serial number is trusted only if it moves forward from the last one.
    const read = r.sn !== null && r.sn > prev && r.sn <= prev + 30 ? r.sn : null;
    const sn = read ?? prev + 1;
    prev = sn;
    out.push({
      key: `r${i}-${b.id}`,
      sn,
      snGuessed: read === null,
      slot: b.slot,
      date: fixYear(b.drawDate, meta.date),
      series: b.series,
      perNumber: b.perNumber,
      from: b.from,
      to: b.to,
      qty: b.qty,
      amountRead: r.amount,
      notes: [
        ...r.issues,
        // A and H look alike on a photo of thermal print.
        ...(/H$/.test(b.series) && !r.issues.some((x) => x.includes(b.series)) ? [`Series ${b.series}: A and H look alike on photos, check the letter`] : [])
      ]
    });
  });
  return out;
}

export function readReceiptText(text: string): { meta: ReceiptMeta; rows: ReviewRow[]; unreadable: string[] } {
  const meta = readReceiptMeta(text);
  const fallbackYear = meta.date ? Number(meta.date.slice(0, 4)) : new Date().getFullYear();
  const parsed = parseReceipt(text, fallbackYear);
  return { meta, rows: toReviewRows(parsed.rows, meta), unreadable: parsed.unreadable };
}

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const near = (a: number, b: number, tol = 0.51) => Math.abs(a - b) <= tol;

export type AmountStatus = "match" | "cut" | "differs" | "missing";

/** Compares the amount printed on a row with quantity × rate. */
export function amountStatus(r: Pick<ReviewRow, "qty" | "amountRead">, rate: number | null): AmountStatus {
  if (r.amountRead === null) return "missing";
  if (!rate) return "match";
  const want = r.qty * rate;
  if (near(r.amountRead, want)) return "match";
  // A cut-off amount reads as the leading digits of the real one.
  const wantInt = String(Math.round(want));
  const readInt = String(Math.trunc(r.amountRead));
  if (Number.isInteger(r.amountRead) && readInt.length < wantInt.length && wantInt.startsWith(readInt)) return "cut";
  return "differs";
}

/** Per-row problems that block saving. */
export function rowErrors(r: ReviewRow): string[] {
  const e: string[] = [];
  if (!/^[0-9]{1,3}[A-Z]$/.test(r.series)) e.push("Series looks like 78G");
  if (!/^\d{5}$/.test(pad5(r.from)) || r.from < 0 || r.from > 99999) e.push("First number needs 5 digits");
  if (r.to < r.from) e.push("Last number is before the first");
  if (!perNumberFor(codeForPerNumber(r.perNumber))) e.push("Choose how many series");
  else if (r.qty !== rowNumbers(r) * r.perNumber) e.push(`Qty ${r.qty} ≠ ${rowNumbers(r)} numbers × ${r.perNumber} series`);
  return e;
}

/** Receipt-wide checks shown before the seller confirms. */
export function receiptChecks(meta: ReceiptMeta, rows: ReviewRow[], existing: Bundle[] = []): Check[] {
  const checks: Check[] = [];
  const sum = rows.reduce((a, r) => a + r.qty, 0);

  // Serial numbers: 1..N with nothing missing.
  const sns = rows.map((r) => r.sn);
  const last = Math.max(0, ...sns);
  const missing: number[] = [];
  for (let n = 1; n <= last; n++) if (!sns.includes(n)) missing.push(n);
  const dup = sns.filter((n, i) => sns.indexOf(n) !== i);
  const guessed = rows.filter((r) => r.snGuessed).map((r) => r.sn);
  if (!rows.length) checks.push({ id: "sn", level: "error", text: "No ticket rows found. Retake the photo flat, in good light, with the whole receipt in view." });
  else if (missing.length || dup.length)
    checks.push({ id: "sn", level: "error", text: `${missing.length ? `Row${missing.length > 1 ? "s" : ""} ${missing.join(", ")} missing` : ""}${missing.length && dup.length ? "; " : ""}${dup.length ? `row ${[...new Set(dup)].join(", ")} twice` : ""}. Add or remove rows to match the receipt.` });
  else if (guessed.length)
    checks.push({ id: "sn", level: "warn", text: `All ${last} rows in order. Row number${guessed.length > 1 ? "s" : ""} ${guessed.join(", ")} not clear on the photo: check those rows.` });
  else checks.push({ id: "sn", level: "ok", text: `All ${last} rows found, SN 1 to ${last}.` });

  // Rows that don't add up.
  const bad = rows.filter((r) => rowErrors(r).length);
  if (bad.length) checks.push({ id: "rows", level: "error", text: `${bad.length} row${bad.length > 1 ? "s" : ""} to fix (SN ${bad.map((r) => r.sn).join(", ")}).` });
  else if (rows.length) checks.push({ id: "rows", level: "ok", text: "Every row: tickets = numbers × series." });

  // Total tickets.
  if (meta.totalQty !== null) {
    checks.push(
      meta.totalQty === sum
        ? { id: "qty", level: "ok", text: `Total ${sum.toLocaleString("en-IN")} tickets matches the receipt.` }
        : { id: "qty", level: "error", text: `Rows add up to ${sum.toLocaleString("en-IN")} tickets but the receipt total says ${meta.totalQty.toLocaleString("en-IN")}.` }
    );
  } else if (rows.length) {
    checks.push({ id: "qty", level: "warn", text: `Total not readable on the photo. Check the receipt says ${sum.toLocaleString("en-IN")} tickets.` });
  }

  // Rate and amount.
  if (!meta.rate) {
    checks.push({ id: "rate", level: "error", text: "Rate per ticket not readable. Type it in from the receipt (e.g. 6.62)." });
  } else {
    const cost = Math.round(sum * meta.rate * 100) / 100;
    if (meta.totalAmount !== null) {
      checks.push(
        near(meta.totalAmount, cost, 1)
          ? { id: "amount", level: "ok", text: `${sum.toLocaleString("en-IN")} × ₹${meta.rate} = ${money(cost)}, matches the receipt total.` }
          : { id: "amount", level: "error", text: `${sum.toLocaleString("en-IN")} × ₹${meta.rate} = ${money(cost)}, but the receipt total says ${money(meta.totalAmount)}.` }
      );
    } else if (rows.length) {
      checks.push({ id: "amount", level: "warn", text: `Amount total not readable. Check the receipt says ${money(cost)} (${sum.toLocaleString("en-IN")} × ₹${meta.rate}).` });
    }
    const differs = rows.filter((r) => amountStatus(r, meta.rate) === "differs");
    if (differs.length) checks.push({ id: "rowamt", level: "warn", text: `Amount on SN ${differs.map((r) => r.sn).join(", ")} doesn't match qty × ₹${meta.rate}: check those rows.` });
  }

  // Draw dates should be on or just after the receipt date.
  if (meta.date) {
    const t = Date.parse(meta.date);
    const odd = rows.filter((r) => {
      const d = (Date.parse(r.date) - t) / 86_400_000;
      return d < 0 || d > 7;
    });
    if (odd.length) checks.push({ id: "date", level: "warn", text: `Draw date on SN ${odd.map((r) => r.sn).join(", ")} is not within a week after the receipt date.` });
  } else if (rows.length) {
    checks.push({ id: "date", level: "warn", text: "Receipt date not readable. Check the draw dates." });
  }

  // Already in the ledger.
  if (meta.dcNo && meta.date && existing.some((b) => b.receipt?.dcNo === meta.dcNo && b.receipt.date === meta.date)) {
    checks.push({ id: "dup", level: "error", text: `Receipt DC No ${meta.dcNo} of ${meta.date} is already in the ledger.` });
  } else {
    const same = rows.filter((r) => existing.some((b) => b.date === r.date && b.slot === r.slot && b.series === r.series && b.from <= r.to && r.from <= b.to));
    if (same.length) checks.push({ id: "dup", level: "warn", text: `SN ${same.map((r) => r.sn).join(", ")} overlap tickets already in the ledger.` });
  }
  return checks;
}

export interface ImportChoices {
  supplier: string;
  rate: string;
  sellPrice: string;
  paid: "now" | "credit";
}

/** Builds ledger bundles from the confirmed rows. Returns an error message if anything is invalid. */
export function bundlesFromReceipt(meta: ReceiptMeta, rows: ReviewRow[], c: ImportChoices): Array<Omit<Bundle, "id" | "unsold" | "addedAt">> | string {
  const out: Array<Omit<Bundle, "id" | "unsold" | "addedAt">> = [];
  for (const r of rows) {
    const errs = rowErrors(r);
    if (errs.length) return `SN ${r.sn}: ${errs[0]}`;
    const input: BundleInput = {
      date: r.date,
      slot: r.slot,
      series: r.series,
      perNumber: String(r.perNumber),
      from: pad5(r.from),
      to: pad5(r.to),
      buyPrice: c.rate,
      sellPrice: c.sellPrice,
      supplier: c.supplier,
      paid: c.paid
    };
    const p = parseBundle(input);
    if (typeof p === "string") return `SN ${r.sn}: ${p}`;
    out.push({ ...p, receipt: { dcNo: meta.dcNo ?? undefined, date: meta.date ?? undefined, sn: r.sn } });
  }
  return out;
}
