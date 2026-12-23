import { formatDrawDate } from "../domain/time";
import { formatRupees, round2 } from "../ledger/domain";
import { drawInstant, istDate } from "../premium/draws";
import type { StockBatch } from "../premium/receipt";
import { boughtLines, prizeLines, soldLines, unsoldLines, type PrizeLine } from "./book";
import { shopTotals, type BundleOutcome, type ShopTotals } from "./domain";
import { drawOf, rangeOf } from "./edits";
import type { ShopLedger } from "./store";

/** One part of the ledger as plain rows, for a spreadsheet or a PDF. */
export interface Table { title: string; head: string[]; rows: string[][]; total?: string[]; /** Column widths, as shares. */ widths: number[]; /** Columns of figures. */ right: number[] }
export type Report = "bought" | "sold" | "unsold" | "prizes" | "profit" | "edits";
export const REPORTS: { id: Report; label: string }[] = [
  { id: "bought", label: "Tickets bought" }, { id: "sold", label: "Tickets sold" }, { id: "unsold", label: "Returned and unsold" }, { id: "prizes", label: "Prize money" }, { id: "profit", label: "Profit and loss" }, { id: "edits", label: "Edit history" }
];

export type ProfitUnit = "draw" | "day" | "week" | "month";
export interface ProfitRow { key: string; label: string; t: ShopTotals }
const monday = (d: string) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const plusSix = (d: string) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 6); return x.toISOString().slice(0, 10); };
/** Draws already held, added up by draw, day, week (from Monday) or month. Newest first. */
export function profitRows(rows: BundleOutcome[], unit: ProfitUnit): ProfitRow[] {
  const by = new Map<string, BundleOutcome[]>();
  for (const r of rows) {
    const { date, slot } = r.bundle;
    const k = unit === "draw" ? `${date}|${slot}` : unit === "day" ? date : unit === "week" ? monday(date) : date.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), r]);
  }
  return [...by].sort(([a], [b]) => b.localeCompare(a)).map(([key, rs]) => ({
    key, t: shopTotals(rs),
    label: unit === "draw" ? drawOf((rs[0] as BundleOutcome).bundle) : unit === "day" ? formatDrawDate(key) : unit === "week" ? `${formatDrawDate(key, "short")} – ${formatDrawDate(plusSix(key), "short")}` : new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
  }));
}

export const paidText = (credit: boolean, due: number, cash = "Cash") => (!credit ? cash : due > 0 ? "On credit" : "Credit, paid");
export const prizeState = (p: PrizeLine) => (p.part === "returned" ? "No prize" : p.collected ? "Collected" : "Not collected");
const rs = formatRupees;
const shortDraw = (b: Parameters<typeof drawOf>[0]) => drawOf(b).replace("Dear ", "");
const num = (n: number) => n.toLocaleString("en-IN");
const sum = <T,>(xs: T[], f: (x: T) => number) => round2(xs.reduce((s, x) => s + f(x), 0));

export function reportTables(which: Report[], d: { rows: BundleOutcome[]; ledger: ShopLedger; batches: StockBatch[]; first: string; last: string; now: number }): Table[] {
  const { first, last, now } = d;
  const rows = d.rows.filter((r) => r.bundle.date >= first && r.bundle.date <= last);
  const bundles = rows.map((r) => r.bundle);
  const sold = soldLines(bundles, d.batches, d.ledger.credit, now);
  const make: Record<Report, () => Table> = {
    bought: () => {
      const l = boughtLines(bundles);
      return { title: "Tickets bought", head: ["Agency", "Draw", "Tickets of", "Count", "Price", "Total", "Payment", "Still to pay"], widths: [18, 14, 18, 7, 8, 12, 12, 12], right: [3, 4, 5, 7],
        rows: l.map((x) => [x.bundle.supplier, shortDraw(x.bundle), `${x.bundle.series} ${rangeOf(x.bundle)}`, num(x.tickets), rs(x.price), rs(x.amount), paidText(x.bundle.paid === "credit", x.due), rs(x.due)]),
        total: ["Total", "", "", num(sum(l, (x) => x.tickets)), "", rs(sum(l, (x) => x.amount)), "", rs(sum(l, (x) => x.due))] };
    },
    sold: () => ({ title: "Tickets sold", head: ["Customer", "Draw", "Numbers", "Count", "Price", "Total", "Payment", "Still to pay"], widths: [16, 13, 27, 7, 7, 11, 11, 11], right: [3, 4, 5, 7],
      rows: sold.map((x) => [x.who ?? "Unknown customer", shortDraw(x), `${x.series} ${x.text}`, num(x.tickets), rs(x.price), rs(x.amount), paidText(!!x.credit, x.due, "Paid"), rs(x.due)]),
      // One credit entry can cover several lines, so its due is counted once.
      total: ["Total", "", "", num(sum(sold, (x) => x.tickets)), "", rs(sum(sold, (x) => x.amount)), "", rs(sum([...new Map(sold.filter((x) => x.credit).map((x) => [x.credit?.id, x])).values()], (x) => x.due))] }),
    unsold: () => {
      const back = unsoldLines(bundles, "returned", now);
      const kept = unsoldLines(bundles, "kept", now);
      return { title: "Returned and unsold", head: ["What happened", "Draw", "Numbers", "Count", "Agency", "Refund", "Cost to you"], widths: [16, 13, 32, 7, 17, 11, 11], right: [3, 5, 6],
        rows: [...back.map((x) => ["Returned", shortDraw(x.bundle), `${x.bundle.series} ${x.nums}`, num(x.tickets), x.bundle.supplier, rs(x.amount), "–"]), ...kept.map((x) => ["Kept, not returned", shortDraw(x.bundle), `${x.bundle.series} ${x.nums}`, num(x.tickets), x.bundle.supplier, "–", rs(x.amount)])],
        total: ["Total", "", "", num(sum([...back, ...kept], (x) => x.tickets)), "", rs(sum(back, (x) => x.amount)), rs(sum(kept, (x) => x.amount))] };
    },
    prizes: () => {
      const l = prizeLines(rows, sold);
      return { title: "Prize money", head: ["Number", "Draw", "Prize", "Ticket was", "Count", "Ticket prize", "Seller prize", "Paid to customer", "Agency pays", "Status"], widths: [9, 13, 11, 16, 7, 11, 11, 11, 12, 11], right: [4, 5, 6, 7, 8],
        rows: l.map((p) => [p.number, shortDraw(p.bundle), p.tierLabel, p.part === "sold" ? `Sold to ${p.sale?.who ?? "unknown"}` : p.part === "kept" ? "Kept unsold" : "Returned", num(p.tickets), p.part === "kept" ? rs(p.prize) : "–", rs(p.seller), p.cash ? rs(p.cash) : "–", rs(p.claim), prizeState(p)]),
        total: ["Total", "", "", "", num(sum(l, (p) => p.tickets)), rs(sum(l, (p) => p.prize)), rs(sum(l, (p) => p.seller)), rs(sum(l, (p) => p.cash)), rs(sum(l, (p) => p.claim)), ""] };
    },
    profit: () => {
      const l = profitRows(rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now), "draw");
      const cells = (t: ShopTotals) => [num(t.sold), rs(t.sales), rs(t.refund), rs(t.unsoldPrizes), rs(round2(t.sellerSold + t.sellerKept)), rs(t.cost), rs(t.profit)];
      return { title: "Profit and loss by draw", head: ["Draw", "Sold", "Sales", "Refunds", "Prizes kept", "Seller prizes", "Ticket cost", "Profit"], widths: [19, 8, 12, 11, 12, 12, 13, 13], right: [1, 2, 3, 4, 5, 6, 7], rows: l.map((x) => [x.label, ...cells(x.t)]), total: ["Total", ...cells(shopTotals(rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now)))] };
    },
    edits: () => ({ title: "Edit history", head: ["When", "What", "Changed", "Before", "After"], widths: [16, 30, 22, 16, 16], right: [],
      rows: d.ledger.history.filter((e) => { const day = istDate(Date.parse(e.at)); return day >= first && day <= last; }).map((e) => [whenText(e.at), e.label, e.field, e.from, e.to]) })
  };
  return which.map((w) => make[w]());
}
export const whenText = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** For a spreadsheet: amounts become plain numbers, and text a spreadsheet could run as a formula is made harmless. */
export function tablesCsv(tables: Table[]): string {
  const cell = (v: string, figure: boolean) => {
    const x = figure && /^[−-]?₹?[\d,]+(\.\d+)?$/.test(v) ? v.replace(/[₹,]/g, "").replace("−", "-") : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
  };
  return `\uFEFF${tables.map((t) => [t.title, t.head.join(","), ...[...t.rows, ...(t.total ? [t.total] : [])].map((r) => r.map((c, i) => cell(c, t.right.includes(i))).join(","))].join("\r\n")).join("\r\n\r\n")}`;
}
