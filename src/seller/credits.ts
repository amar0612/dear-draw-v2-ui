import { addDays, istDate } from "../premium/draws";
import { round2 } from "../ledger/domain";
import { refundOf, returnedCount, ticketsIn, type Bundle, type CreditEntry } from "./domain";
import { bundleLabel, owedOn } from "./edits";
import { shopLedgerStore, type ShopLedger } from "./store";

/** Credit is brought up again a week after it was written, and a week after each time the seller puts it off. */
export const REMIND_DAYS = 7;

export interface CreditItem {
  id: string;
  /** A customer owes the shop, the shop owes an agency, or an agency owes a refund on tickets already paid for. */
  kind: "customer" | "supplier" | "refund";
  party: string;
  text: string;
  /** The day it was written. */
  date: string;
  amount: number;
  /** What has been paid, as typed on this one. */
  paid: number;
  due: number;
  remindOn: string;
  /** Not settled, and its reminder day has come. */
  late: boolean;
  credit?: CreditEntry;
  bundle?: Bundle;
  /** Paid in full and then partly returned: the agency owes this back. Getting it brings "paid so far" down to this. */
  back?: number;
}

export function creditItems({ credit, bundles }: Pick<ShopLedger, "credit" | "bundles">, now: number): CreditItem[] {
  const today = istDate(now);
  const out: CreditItem[] = [];
  /** Payments not tied to one credit are taken off the oldest first. */
  const loose = new Map<string, number>();
  const who = (kind: string, party: string) => `${kind}|${party.trim().toLowerCase()}`;
  const spare = (k: string, amount: number) => loose.set(k, round2((loose.get(k) ?? 0) + amount));
  const add = (x: Omit<CreditItem, "remindOn" | "late">, remindAt?: string) => out.push({ ...x, remindOn: remindAt ?? addDays(x.date, REMIND_DAYS), late: false });
  for (const e of credit) {
    if (e.type === "paid") spare(who(e.kind, e.party), e.amount);
    else add({ id: e.id, kind: e.kind, party: e.party, text: e.note ?? "On credit", date: e.date, amount: e.amount, paid: e.settled ?? 0, due: Math.max(0, round2(e.amount - (e.settled ?? 0))), credit: e }, e.remindAt);
  }
  for (const b of bundles) {
    const day = Number.isNaN(Date.parse(b.addedAt)) ? b.date : istDate(Date.parse(b.addedAt));
    const text = `${bundleLabel(b)}, ${ticketsIn(b)} tickets`;
    if (b.paid === "credit") {
      const left = round2(ticketsIn(b) * b.buyPrice - refundOf(b) - (b.paidSoFar ?? 0));
      if (left < 0) spare(who("supplier", b.supplier), -left);
      add({ id: b.id, kind: "supplier", party: b.supplier, text, date: day, amount: owedOn(b), paid: b.paidSoFar ?? 0, due: Math.max(0, left), bundle: b }, b.remindAt);
    } else if (refundOf(b) > 0) {
      add({ id: b.id, kind: "refund", party: b.supplier, text: `${returnedCount(b)} returned of ${bundleLabel(b)}`, date: day, amount: refundOf(b), paid: b.refundReceived ? refundOf(b) : 0, due: b.refundReceived ? 0 : refundOf(b), bundle: b }, b.remindAt);
    }
  }
  out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const over: CreditItem[] = [];
  for (const x of out) {
    const k = who(x.kind, x.party);
    const off = Math.min(x.due, loose.get(k) ?? 0);
    if (off > 0) { x.due = round2(x.due - off); spare(k, -off); }
    x.late = x.due > 0 && x.remindOn <= today;
  }
  // What was paid too much and no other stock has used up comes back from the agency.
  for (const x of [...out].reverse()) {
    const b = x.bundle;
    if (!b || x.kind !== "supplier") continue;
    const k = who("supplier", b.supplier);
    const due = Math.min(loose.get(k) ?? 0, Math.max(0, round2((b.paidSoFar ?? 0) - owedOn(b))));
    if (due <= 0) continue;
    spare(k, -due);
    over.push({ ...x, id: `${x.id}-back`, kind: "refund", text: `${returnedCount(b)} returned of ${bundleLabel(b)}, already paid for`, amount: due, paid: 0, due, late: x.remindOn <= today, back: round2((b.paidSoFar ?? 0) - due) });
  }
  return [...out, ...over];
}

/** Quietens one reminder for another week. The money is still owed. */
export function remindLater(x: Pick<CreditItem, "id" | "credit" | "bundle">, now: number) {
  const remindAt = addDays(istDate(now), REMIND_DAYS);
  const put = <T extends { id: string }>(xs: T[]) => xs.map((y) => (y.id === (x.bundle?.id ?? x.id) ? { ...y, remindAt } : y));
  shopLedgerStore().patch((s) => (x.credit ? { ...s, credit: put(s.credit) } : { ...s, bundles: put(s.bundles) }));
}
