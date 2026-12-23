import type { Result } from "../api/types";
import { makeDrawId } from "../domain/drawId";
import { FIRST_PRIZE_TAX, PRIZES, round2, type TierId } from "../ledger/domain";
import { addDays } from "../domain/time";
import type { DrawSlot, StockBatch } from "../premium/receipt";

/**
 * Shop ledger: what a seller received, what was left unsold at draw time,
 * which of their tickets won, and the money. Kept on this device only.
 *
 * A bundle is stock for one draw: a number range (54650–54699) held in a
 * number of series each (5, 10, … 200, as on agency receipts), starting
 * at a series prefix (78G). Unsold tickets are counted per number.
 */

export const SLOT_DEF: Record<DrawSlot, string> = { "1pm": "nl-dear-1pm", "6pm": "sk-dear-6pm", "8pm": "nl-dear-8pm" };
export const SELLER_KEEP_DAYS = 90;
export const MAX_NUMBERS = 1000;

export interface Bundle {
  id: string;
  /** Draw date YYYY-MM-DD and slot. */
  date: string;
  slot: DrawSlot;
  /** First series, e.g. "78G". */
  series: string;
  /** Series held of each number. */
  perNumber: number;
  from: number;
  to: number;
  /** Rupees per ticket. */
  buyPrice: number;
  sellPrice: number;
  supplier: string;
  paid: "now" | "credit";
  /** Tickets kept unsold per number, 1..perNumber. They are the shop's loss, and any prize on them is the shop's. */
  unsold: Record<string, number>;
  /** Tickets returned to the agency per number. Refunded; any prize on them is the agency's. Locked at draw time. */
  returned?: Record<string, number>;
  /** When returns were last changed (ISO). */
  returnedAt?: string;
  /** Refund per returned ticket. Defaults to the buying price. */
  refundPrice?: number;
  /** For a bundle already paid for: the agency has paid the refund back. */
  refundReceived?: boolean;
  /** When unsold counts were last changed (ISO). */
  unsoldAt?: string;
  /** Seller's answer when a 1st-prize number is in the bundle: do they hold the winning series, and was it unsold? */
  first?: { held: boolean; unsold: boolean; returned?: boolean };
  /** Desk stock batch this came from, if imported. */
  deskId?: string;
  /** Agency receipt this came from, if uploaded. */
  receipt?: { dcNo?: string; date?: string; sn: number };
  addedAt: string;
  /** Stock on credit: how much of it has been paid to the agency. */
  paidSoFar?: number;
  /** Prizes the shop has received, by `claimKey`. */
  collected?: string[];
  /** Winning tickets whose prize the shop paid to the customer itself, by `claimKey`. The agency owes that money back. */
  cashed?: Record<string, number>;
  /** How many of those the agency has paid back. */
  cashBack?: Record<string, number>;
  /** Who came with a winning ticket, by number. It stands before the name the ticket was sold under. */
  winners?: Record<string, string>;
  /** Stock on credit: the day to be reminded of it again (YYYY-MM-DD). */
  remindAt?: string;
}

/** One change made in the ledger. These are only ever added, never changed or deleted. */
export interface Edit {
  id: string;
  at: string;
  /** What was changed: a bundle, a credit entry, or "rates". */
  item: string;
  label: string;
  field: string;
  from: string;
  to: string;
  /** Made after the day was locked, with the admin's approval. */
  admin?: true;
  /** Money that changed hands with this edit. */
  paid?: { kind: PartyKind; party: string; amount: number };
}
/** The ledger bundle for the same tickets, whether brought in from the desk or read from a receipt. */
export const ledgerTwin = (b: StockBatch, bundles: Bundle[]) =>
  bundles.find((x) => x.deskId === b.id) ??
  bundles.find((x) => !x.deskId && x.date === b.drawDate && x.slot === b.slot && x.series === b.series && x.from === b.from && x.to === b.to);
/** 12101–12105, 12107 */
export function rangeText(nums: number[]): string {
  const s = [...nums].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (s[j + 1] === (s[j] ?? 0) + 1) j++;
    out.push(i === j ? pad5(s[i] ?? 0) : `${pad5(s[i] ?? 0)}–${pad5(s[j] ?? 0)}`);
    i = j + 1;
  }
  return out.join(", ");
}
export const claimKey = (number: string, tier: TierId, part: "sold" | "kept") => `${number}|${tier}|${part}`;
/** Numbers given back on the Tickets page, as ticket counts. */
export const returnedMap = (b: { returned?: number[]; perNumber: number }): Record<string, number> => Object.fromEntries((b.returned ?? []).map((n) => [pad5(n), b.perNumber]));

export const pad5 = (n: number) => String(n).padStart(5, "0");
export const drawIdOfBundle = (b: Pick<Bundle, "slot" | "date">) => makeDrawId(SLOT_DEF[b.slot], b.date);
export const numbersIn = (b: Pick<Bundle, "from" | "to">): number[] => Array.from({ length: b.to - b.from + 1 }, (_, i) => b.from + i);
export const ticketsIn = (b: Pick<Bundle, "from" | "to" | "perNumber">) => (b.to - b.from + 1) * b.perNumber;
export const unsoldCount = (b: Pick<Bundle, "unsold">) => Object.values(b.unsold).reduce((s, n) => s + n, 0);
export const returnedCount = (b: Pick<Bundle, "returned">) => Object.values(b.returned ?? {}).reduce((s, n) => s + n, 0);
export const refundPriceOf = (b: Pick<Bundle, "refundPrice" | "buyPrice">) => b.refundPrice ?? b.buyPrice;
/** Refund owed for returned tickets. */
export const refundOf = (b: Pick<Bundle, "returned" | "refundPrice" | "buyPrice">) => round2(returnedCount(b) * refundPriceOf(b));
export const isExpiredBundle = (b: Pick<Bundle, "date">, today: string) => addDays(b.date, SELLER_KEEP_DAYS) <= today;

/** What one winning ticket brings the shop as the seller. */
export const sellerPrize = (id: TierId) => prize(id).seller;
/** A ticket prize as it is paid out: the 1st prize comes after tax. */
export const afterTax = (id: TierId, amount: number) => (id === "first" ? round2(amount * (1 - FIRST_PRIZE_TAX)) : amount);
/** Tickets of one number that were sold: neither returned nor kept. */
export const soldOf = (b: Pick<Bundle, "perNumber" | "returned" | "unsold">, num: string) => Math.max(0, b.perNumber - (b.returned?.[num] ?? 0) - (b.unsold[num] ?? 0));

const prize = (id: TierId) => PRIZES.find((p) => p.id === id) ?? PRIZES[0];

export interface BundleWin {
  number: string;
  tierId: TierId;
  tierLabel: string;
  each: number;
  sold: number;
  unsold: number;
  /** Winning tickets returned to the agency: the prize is the agency's. */
  returned: number;
}

export interface BundleOutcome {
  bundle: Bundle;
  tickets: number;
  /** Returned to the agency for a refund. */
  returned: number;
  /** Kept unsold: a loss, but prizes on them are the shop's. */
  unsold: number;
  sold: number;
  cost: number;
  /** Money back for returned tickets. */
  refund: number;
  sales: number;
  /** Prize money on unsold tickets: it belongs to the shop. */
  unsoldPrizes: number;
  /** Kept-unsold tickets that won. */
  unsoldWinners: number;
  /** What those winners add to profit: prize money minus the ticket price paid for them. */
  unsoldWinNet: number;
  /** Kept-unsold tickets that did not win: their price is lost. */
  unsoldLosers: number;
  unsoldLoss: number;
  /** Prize money on tickets the shop sold: it belongs to the buyers. */
  soldPrizes: number;
  /** The seller's own prizes, on winning tickets sold and on winning tickets kept. */
  sellerSold: number;
  sellerKept: number;
  profit: number;
  wins: BundleWin[];
  /** The 1st-prize number is in this bundle and the seller has not said whether they hold its series. */
  firstToConfirm: { number: string; series: string } | null;
  status: "waiting" | "done";
  provisional: boolean;
}

function split(entry: string): { series: string | null; number: string } | null {
  const m = /^(?:(\S+) )?(\d+)$/.exec(entry.trim());
  return m && m[2] ? { series: m[1] ?? null, number: m[2] } : null;
}
const entries = (r: Result, id: string) => r.tiers.find((t) => t.id === id)?.entries ?? [];

/** Wins in a bundle, per number, split between sold, kept-unsold and returned tickets. */
export function bundleWins(b: Pick<Bundle, "from" | "to" | "perNumber" | "unsold" | "returned" | "first">, r: Result): { wins: BundleWin[]; firstToConfirm: BundleOutcome["firstToConfirm"] } {
  const wins: BundleWin[] = [];
  let firstToConfirm: BundleOutcome["firstToConfirm"] = null;
  const firsts = entries(r, "first").map(split).filter((x): x is { series: string | null; number: string } => !!x);
  const seconds = new Set(entries(r, "second").map((e) => split(e)?.number));
  const lower = (["third", "fourth", "fifth"] as const).map((id) => ({ id, last4: new Set(entries(r, id).map((e) => (split(e)?.number ?? "").slice(-4))) }));
  const add = (number: string, id: TierId, total: number, unsold: number, returned: number) => {
    if (total <= 0) return;
    const r = Math.min(Math.max(0, returned), total);
    const u = Math.min(Math.max(0, unsold), total - r);
    wins.push({ number, tierId: id, tierLabel: prize(id).label, each: prize(id).amount, sold: total - r - u, unsold: u, returned: r });
  };
  for (const n of numbersIn(b)) {
    const num = pad5(n);
    const u = b.unsold[num] ?? 0;
    const ret = b.returned?.[num] ?? 0;
    const top = firsts.find((f) => f.number === num);
    if (top) {
      if (!b.first) firstToConfirm = { number: num, series: top.series ?? "" };
      if (b.first?.held) {
        const fRet = b.first.returned ? 1 : 0;
        const fUns = !fRet && b.first.unsold ? 1 : 0;
        add(num, "first", 1, fUns, fRet);
        add(num, "consolation", b.perNumber - 1, u - fUns, ret - fRet);
      } else {
        add(num, "consolation", b.perNumber, u, ret);
      }
      continue;
    }
    if (seconds.has(num)) {
      add(num, "second", b.perNumber, u, ret);
      continue;
    }
    const hit = lower.find((t) => t.last4.has(num.slice(-4)));
    if (hit) add(num, hit.id, b.perNumber, u, ret);
  }
  return { wins, firstToConfirm };
}

/** `prices`: rupees per ticket for numbers sold at their own price; the rest went at the bundle's selling price. */
export function bundleOutcome(b: Bundle, r: Result | undefined, prices?: Map<string, number>): BundleOutcome {
  const tickets = ticketsIn(b);
  const returned = Math.min(returnedCount(b), tickets);
  const unsold = Math.min(unsoldCount(b), tickets - returned);
  const sold = tickets - returned - unsold;
  const cost = round2(tickets * b.buyPrice);
  const refund = round2(returned * refundPriceOf(b));
  let extra = 0;
  for (const [num, price] of prices ?? []) extra += Math.max(0, b.perNumber - (b.returned?.[num] ?? 0) - (b.unsold[num] ?? 0)) * (price - b.sellPrice);
  const sales = round2(sold * b.sellPrice + extra);
  const { wins, firstToConfirm } = r ? bundleWins(b, r) : { wins: [], firstToConfirm: null };
  const unsoldPrizes = wins.reduce((s, w) => s + w.unsold * afterTax(w.tierId, w.each), 0);
  // A kept-unsold ticket that wins earns its prize minus the price paid for it; one that doesn't is a loss.
  const unsoldWinners = Math.min(unsold, wins.reduce((s, w) => s + w.unsold, 0));
  const unsoldWinNet = round2(unsoldPrizes - unsoldWinners * b.buyPrice);
  const unsoldLosers = unsold - unsoldWinners;
  const unsoldLoss = round2(unsoldLosers * b.buyPrice);
  const soldPrizes = wins.reduce((s, w) => s + w.sold * w.each, 0);
  const sellerSold = round2(wins.reduce((s, w) => s + w.sold * sellerPrize(w.tierId), 0));
  const sellerKept = round2(wins.reduce((s, w) => s + w.unsold * sellerPrize(w.tierId), 0));
  return {
    bundle: b, tickets, returned, unsold, sold, cost, refund, sales, unsoldPrizes, unsoldWinners, unsoldWinNet, unsoldLosers, unsoldLoss, soldPrizes, sellerSold, sellerKept,
    // Kept-unsold tickets are a loss (cost, no sale); returned ones are refunded.
    profit: round2(sales - cost + refund + unsoldPrizes + sellerSold + sellerKept), wins, firstToConfirm,
    status: r ? "done" : "waiting", provisional: !!r && r.verification !== "verified"
  };
}

/** Money lost on tickets kept unsold that did not win (paid for, not sold, not returned). */
export function unsoldLoss(rows: BundleOutcome[]): number {
  return round2(rows.reduce((s, r) => s + r.unsoldLoss, 0));
}

export interface ShopTotals {
  bundles: number;
  tickets: number;
  sold: number;
  unsold: number;
  returned: number;
  cost: number;
  refund: number;
  sales: number;
  unsoldPrizes: number;
  unsoldWinners: number;
  unsoldWinNet: number;
  unsoldLosers: number;
  unsoldLoss: number;
  soldPrizes: number;
  sellerSold: number;
  sellerKept: number;
  profit: number;
  winningSold: number;
}

export function shopTotals(rows: BundleOutcome[]): ShopTotals {
  const t: ShopTotals = { bundles: rows.length, tickets: 0, sold: 0, unsold: 0, returned: 0, cost: 0, refund: 0, sales: 0, unsoldPrizes: 0, unsoldWinners: 0, unsoldWinNet: 0, unsoldLosers: 0, unsoldLoss: 0, soldPrizes: 0, sellerSold: 0, sellerKept: 0, profit: 0, winningSold: 0 };
  for (const r of rows) {
    t.tickets += r.tickets; t.sold += r.sold; t.unsold += r.unsold; t.returned += r.returned; t.cost += r.cost; t.refund += r.refund; t.sales += r.sales;
    t.sellerSold += r.sellerSold; t.sellerKept += r.sellerKept;
    t.unsoldPrizes += r.unsoldPrizes; t.soldPrizes += r.soldPrizes; t.profit += r.profit;
    t.unsoldWinners += r.unsoldWinners; t.unsoldWinNet += r.unsoldWinNet; t.unsoldLosers += r.unsoldLosers; t.unsoldLoss += r.unsoldLoss;
    t.winningSold += r.wins.reduce((s, w) => s + w.sold, 0);
  }
  t.unsoldWinNet = round2(t.unsoldWinNet); t.unsoldLoss = round2(t.unsoldLoss);
  t.sellerSold = round2(t.sellerSold); t.sellerKept = round2(t.sellerKept);
  t.cost = round2(t.cost); t.refund = round2(t.refund); t.sales = round2(t.sales); t.profit = round2(t.profit);
  return t;
}

/** Unsold counts can be changed after the draw, but the ledger says so. */
export function changedAfterDraw(b: Pick<Bundle, "unsoldAt" | "date" | "slot">, drawAt: (b: Pick<Bundle, "date" | "slot">) => number): boolean {
  return !!b.unsoldAt && Date.parse(b.unsoldAt) > drawAt(b);
}

export interface BundleInput {
  date: string;
  slot: DrawSlot;
  series: string;
  perNumber: string;
  from: string;
  to: string;
  buyPrice: string;
  sellPrice: string;
  supplier: string;
  paid: "now" | "credit";
}

export const SERIES_RE = /^[0-9]{1,3}[A-Z]$/;

/** Validates a bundle form. Returns the fields or an error message. */
export function parseBundle(i: BundleInput): Omit<Bundle, "id" | "unsold" | "addedAt"> | string {
  const series = i.series.trim().toUpperCase();
  if (!SERIES_RE.test(series)) return "Series looks like 78G: up to three digits and a letter.";
  const per = Number(i.perNumber);
  if (!Number.isInteger(per) || per < 1 || per > 200) return "Tickets of each number must be between 1 and 200.";
  const fromS = i.from.trim();
  const toS = i.to.trim() || fromS;
  if (!/^\d{5}$/.test(fromS)) return "First number must have 5 digits.";
  if (!/^\d{1,5}$/.test(toS)) return "Last number must have up to 5 digits.";
  const from = Number(fromS);
  // "699" after 54650 means 54699, as on receipts.
  const to = toS.length < 5 ? Number(fromS.slice(0, 5 - toS.length) + toS) : Number(toS);
  if (to < from) return "Last number must not be below the first.";
  if (to - from + 1 > MAX_NUMBERS) return `At most ${MAX_NUMBERS} numbers in one bundle.`;
  const buy = Number(i.buyPrice);
  const sell = Number(i.sellPrice);
  if (!i.buyPrice.trim() || !Number.isFinite(buy) || buy < 0 || buy > 10_000) return "Enter the buying price per ticket.";
  if (!i.sellPrice.trim() || !Number.isFinite(sell) || sell < 0 || sell > 10_000) return "Enter the selling price per ticket.";
  const supplier = i.supplier.trim().slice(0, 40);
  if (!supplier) return "Enter the supplier's name.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date)) return "Pick the draw date.";
  return { date: i.date, slot: i.slot, series, perNumber: per, from, to, buyPrice: Math.round(buy * 10000) / 10000, sellPrice: round2(sell), supplier, paid: i.paid };
}

export function bundlesCsv(rows: BundleOutcome[]): string {
  const head = ["Draw date", "Draw", "Series", "Per number", "From", "To", "Tickets", "Returned", "Kept unsold", "Sold", "Buy price", "Sell price", "Cost", "Refund", "Sales", "Prizes on unsold", "Unsold wins net", "Prizes on sold", "Profit", "Supplier", "Paid"];
  const q = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = rows.map(({ bundle: b, ...r }) =>
    [b.date, b.slot.toUpperCase(), b.series, b.perNumber, pad5(b.from), pad5(b.to), r.tickets, r.returned, r.unsold, r.sold, b.buyPrice, b.sellPrice, r.cost, r.refund, r.sales, r.unsoldPrizes, r.unsoldWinNet, r.soldPrizes, r.profit, b.supplier, b.paid === "credit" ? "On credit" : "Paid"].map(q).join(",")
  );
  return [head.join(","), ...lines].join("\n");
}

/* ---------------- Credit ---------------- */

export type PartyKind = "customer" | "supplier";

export interface CreditEntry {
  id: string;
  kind: PartyKind;
  party: string;
  date: string;
  /** "given": customer took tickets on credit / shop took stock on credit. "paid": money paid back. */
  type: "given" | "paid";
  amount: number;
  note?: string;
  addedAt: string;
  /** How much of an amount on credit has been paid back. */
  settled?: number;
  /** The day to be reminded of it again (YYYY-MM-DD). */
  remindAt?: string;
}

export interface PartyBalance {
  kind: PartyKind;
  party: string;
  given: number;
  paid: number;
  /** Supplier only: refunds for returned tickets still to be settled (lowers what the shop owes). */
  refunds: number;
  /** Positive: the customer owes the shop, or the shop owes the supplier. Negative for a supplier: the agency owes the shop. */
  balance: number;
  last: string;
}

const key = (s: string) => s.trim().toLowerCase();

/** Balances per party. Bundles marked "on credit" count as stock taken on credit from their supplier. */
export function balances(entries: CreditEntry[], bundles: Bundle[]): PartyBalance[] {
  const map = new Map<string, PartyBalance>();
  const get = (kind: PartyKind, party: string, date: string) => {
    const k = `${kind}|${key(party)}`;
    let p = map.get(k);
    if (!p) map.set(k, (p = { kind, party: party.trim(), given: 0, paid: 0, refunds: 0, balance: 0, last: date }));
    if (date > p.last) p.last = date;
    return p;
  };
  for (const e of entries) {
    const p = get(e.kind, e.party, e.date);
    if (e.type === "given") p.given += e.amount;
    else p.paid += e.amount;
    p.paid += e.settled ?? 0;
  }
  for (const b of bundles) {
    const refund = refundOf(b);
    if (b.paid === "credit") {
      const p = get("supplier", b.supplier, b.date);
      p.given += round2(ticketsIn(b) * b.buyPrice);
      p.paid += b.paidSoFar ?? 0;
      // A return on credit stock lowers what the shop owes.
      p.refunds += refund;
    } else if (refund > 0 && !b.refundReceived) {
      // Already paid for: the agency owes the refund until it is received.
      get("supplier", b.supplier, b.date).refunds += refund;
    }
  }
  for (const p of map.values()) {
    p.given = round2(p.given);
    p.paid = round2(p.paid);
    p.refunds = round2(p.refunds);
    p.balance = round2(p.given - p.paid - p.refunds);
  }
  return [...map.values()].sort((a, b) => b.balance - a.balance || a.party.localeCompare(b.party));
}

export interface ProfitPoint { key: string; label: string; amount: number; total: number }
/** Profit adding up over a period: one point a day, or one a draw when the period is a single day. */
export function profitPath(rows: BundleOutcome[], days: string[], label: (date: string) => string): ProfitPoint[] {
  const by = new Map<string, number>();
  const one = days.length === 1;
  for (const r of rows) {
    const k = one ? r.bundle.slot : r.bundle.date;
    by.set(k, round2((by.get(k) ?? 0) + r.profit));
  }
  const keys = one ? (["1pm", "6pm", "8pm"] as const).filter((s) => by.has(s)) : days;
  let total = 0;
  return keys.map((k) => {
    const amount = by.get(k) ?? 0;
    total = round2(total + amount);
    return { key: k, label: one ? { "1pm": "1 PM", "6pm": "6 PM", "8pm": "8 PM" }[k as "1pm"] : label(k), amount, total };
  });
}

export interface PartyLine { id: string; date: string; text: string; amount: number; /** The entry or bundle whose "paid so far" can be changed. */ pay?: { credit?: CreditEntry; bundle?: Bundle } }

/** Everything behind one party's balance, newest first. The amounts add up to the balance. */
export function partyHistory(p: Pick<PartyBalance, "kind" | "party">, entries: CreditEntry[], bundles: Bundle[]): PartyLine[] {
  const mine = key(p.party);
  const customer = p.kind === "customer";
  const lines: PartyLine[] = entries
    .filter((e) => e.kind === p.kind && key(e.party) === mine)
    .map((e) => ({ id: e.id, date: e.date, text: `${e.type === "given" ? (customer ? "Gave on credit" : "Stock on credit") : customer ? "Paid you" : "You paid"}${e.note ? ` · ${e.note}` : ""}`, amount: e.type === "given" ? e.amount : -e.amount, ...(e.type === "given" ? { pay: { credit: e } } : {}) }));
  for (const e of entries) if (e.settled && e.kind === p.kind && key(e.party) === mine) lines.push({ id: `${e.id}-paid`, date: e.date, text: customer ? "Paid you" : "You paid", amount: -e.settled });
  if (!customer) {
    for (const b of bundles) {
      if (key(b.supplier) !== mine) continue;
      const what = `${b.series} ${pad5(b.from)}${b.to > b.from ? `–${pad5(b.to)}` : ""}`;
      if (b.paid === "credit") lines.push({ id: b.id, date: b.date, text: `Stock ${what}, ${ticketsIn(b)} tickets`, amount: round2(ticketsIn(b) * b.buyPrice), pay: { bundle: b } });
      if (b.paid === "credit" && b.paidSoFar) lines.push({ id: `${b.id}-paid`, date: b.date, text: `You paid, ${what}`, amount: -b.paidSoFar });
      const refund = refundOf(b);
      if (refund > 0 && (b.paid === "credit" || !b.refundReceived)) lines.push({ id: `${b.id}-refund`, date: b.date, text: `Refund for ${returnedCount(b)} returned, ${what}`, amount: -refund });
    }
  }
  return lines.sort((a, b) => b.date.localeCompare(a.date));
}

const CARRIED = "carried-";
/** Old bundles are deleted, but what is owed on them is not: it moves into the credit book. */
export function carryForward(expired: Bundle[], credit: CreditEntry[], at: string): CreditEntry[] {
  let out = credit;
  const put = (b: Bundle, type: CreditEntry["type"], amount: number) => {
    if (amount <= 0) return;
    const id = `${CARRIED}${type}-${key(b.supplier)}`;
    const old = out.find((e) => e.id === id);
    const next: CreditEntry = { id, kind: "supplier", party: b.supplier, type, note: type === "given" ? "Older stock on credit" : "Paid and refunded on older stock", addedAt: at, date: old && old.date > b.date ? old.date : b.date, amount: round2((old?.amount ?? 0) + amount) };
    out = old ? out.map((e) => (e === old ? next : e)) : [next, ...out];
  };
  for (const b of expired) {
    if (b.paid === "credit") {
      put(b, "given", round2(ticketsIn(b) * b.buyPrice));
      put(b, "paid", b.paidSoFar ?? 0);
    }
    if (b.paid === "credit" || !b.refundReceived) put(b, "paid", refundOf(b));
  }
  return out;
}

export function parseAmount(raw: string): number | null {
  const n = Number(raw.replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? round2(n) : null;
}
