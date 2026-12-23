import { formatDrawDate } from "../domain/time";
import { formatRupees, PRIZES } from "../ledger/domain";
import { SLOT_LABEL, type DrawSlot, type Sale } from "../premium/receipt";
import { pad5, rangeText } from "../seller/domain";
import type { Body, Diff } from "./client";

export interface Line { field: string; from: string; to: string }
const NONE = "None";
const money = (x: unknown) => (typeof x === "number" ? formatRupees(x) : formatRupees(0));
const list = (x: unknown) => (Array.isArray(x) && x.length ? rangeText(x as number[]) : NONE);
/** 00102–00104, 5 each */
function counts(x: unknown): string {
  const by = new Map<number, number[]>();
  for (const [k, v] of Object.entries((x ?? {}) as Record<string, number>)) by.set(v, [...(by.get(v) ?? []), Number(k)]);
  return by.size ? [...by].map(([v, ns]) => `${rangeText(ns)}, ${v} each`).join("; ") : NONE;
}
function sales(x: unknown): string {
  const by = new Map<string, number[]>();
  for (const s of (Array.isArray(x) ? x : []) as Sale[]) {
    const k = `${s.who ?? "Unknown customer"}${s.price === undefined ? "" : `, ${formatRupees(s.price)}`}${s.credit ? ", on credit" : ""}`;
    by.set(k, [...(by.get(k) ?? []), s.n]);
  }
  return by.size ? [...by].map(([k, ns]) => `${rangeText(ns)}: ${k}`).join("; ") : NONE;
}
const claim = (k: string) => { const [n = "", tier] = k.split("|"); return `${n} ${PRIZES.find((p) => p.id === tier)?.label ?? "prize"}`; };
const claims = (x: unknown) => (Array.isArray(x) && x.length ? (x as string[]).map(claim).join(", ") : NONE);
const claimCounts = (x: unknown) => Object.entries((x ?? {}) as Record<string, number>).map(([k, v]) => `${claim(k)} × ${v}`).join(", ") || NONE;
const text = (x: unknown) => (x === undefined || x === null || x === "" ? NONE : typeof x === "object" ? JSON.stringify(x) : String(x));
const yes = (x: unknown) => (x ? "Yes" : "No");
const pay = (x: unknown) => (x === "credit" ? "On credit" : "Cash");

const SAY: Record<string, [label: string, how: (x: unknown) => string]> = {
  name: ["Shop name", text], supplier: ["Agency", text], buyPrice: ["Price per ticket", money], sellPrice: ["Usual selling price", money], paid: ["Payment", pay], paidSoFar: ["Paid so far", money],
  unsold: ["Unsold, not returned", counts], refundPrice: ["Refund per ticket", money], refundReceived: ["Refund received", yes], collected: ["Prize money collected", claims],
  winners: ["Customers with winning tickets", (x) => Object.entries((x ?? {}) as Record<string, string>).map(([n, who]) => `${n} ${who}`).join(", ") || NONE],
  cashed: ["Prizes paid to customers", claimCounts], cashBack: ["Paid back by the agency", claimCounts], sold: ["Numbers sold", list], sales: ["Who bought", sales], holds: ["On hold", sales],
  party: ["Name", text], amount: ["Amount", money], settled: ["Paid so far", money], note: ["Tickets", text], series: ["Series", text], perNumber: ["Tickets of each number", text], from: ["First number", (x) => pad5(Number(x))], to: ["Last number", (x) => pad5(Number(x))],
  buy: ["Bought from", (x) => { const b = x as { supplier?: string; price?: number; paid?: string } | undefined; return b ? `${b.supplier || "Agency not written"}, ${money(b.price)}, ${pay(b.paid)}` : NONE; }],
  first: ["1st prize series", (x) => { const f = x as { held?: boolean; unsold?: boolean; returned?: boolean } | undefined; return !f ? "Not answered" : !f.held ? "Not held" : f.returned ? "Held, returned" : f.unsold ? "Held, not sold" : "Held, sold"; }]
};
/** Marks the app keeps for itself. They change nothing in the money or tickets. */
const QUIET = new Set(["id", "unsoldAt", "returnedAt", "addedAt", "remindAt", "deskId", "code", "qty", "lapsed", "receipt", "slot", "date", "drawDate", "kind", "type"]);
const has = (b: Body | null, k: string) => !!b && b[k] !== undefined;

/** Which tickets or whose credit a change is about. */
export function about(d: Diff): string {
  const a = d.about;
  if (d.kind === "shop") return "Shop name";
  if (d.kind === "credit") return `Credit book: ${text(a.party)}`;
  const slot = SLOT_LABEL[a.slot as DrawSlot] ?? "";
  return `${text(a.series)} ${pad5(Number(a.from))}–${pad5(Number(a.to))} · ${slot}, ${formatDrawDate(text(a.date ?? a.drawDate), "short")}`;
}

/** The server's own difference in plain words. Anything without words of its own is shown as it is, never left out. */
export function describe(d: Diff): Line[] {
  const keys = [...new Set([...Object.keys(d.was ?? {}), ...Object.keys(d.became ?? {})])];
  const what = d.kind === "credit" ? "Credit" : d.kind === "batch" ? "Tickets page" : "Ledger entry";
  const whole: Line[] = !d.was ? [{ field: what, from: "Not in the ledger", to: "Added" }] : !d.became ? [{ field: what, from: "In the ledger", to: "Removed" }] : [];
  return [...whole, ...keys.filter((k) => !QUIET.has(k) && !(k === "settled" && d.kind === "batch")).map((k) => {
    const returned = k === "returned" ? (d.kind === "batch" ? list : counts) : null;
    const [field, how] = returned ? ["Returned", returned] : (SAY[k] ?? [k, text]);
    return { field, from: d.was ? (has(d.was, k) || k === "paid" ? how(d.was[k]) : how(undefined)) : "", to: d.became ? how(d.became[k]) : "" };
  })].filter((l) => l.from !== l.to);
}
