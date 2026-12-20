import type { Result } from "../api/types";
import { makeDrawId } from "../domain/drawId";
import { PRIZES, round2, type TierId } from "../ledger/domain";
import { addDays } from "../domain/time";
import type { DrawSlot } from "../premium/receipt";

/**
 * Shop ledger: what a seller received, what was left unsold at draw time,
 * which of their tickets won, and the money. Kept on this device only.
 *
 * A bundle is stock for one draw: a number range (54650–54699) held in a
 * number of series each (5, 10, … 200, as on agency receipts), starting
 * at a series prefix (78G). Unsold tickets are counted per number.
 */

export const SLOT_DEF: Record<DrawSlot, string> = { "1pm": "nl-dear-1pm", "6pm": "nl-dear-6pm", "8pm": "nl-dear-8pm" };
export const SELLER_KEEP_DAYS = 45;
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
  /** Unsold tickets per number, 1..perNumber. Missing = all sold. */
  unsold: Record<string, number>;
  /** When unsold counts were last changed (ISO). */
  unsoldAt?: string;
  /** Seller's answer when a 1st-prize number is in the bundle: do they hold the winning series, and was it unsold? */
  first?: { held: boolean; unsold: boolean };
  /** Desk stock batch this came from, if imported. */
  deskId?: string;
  /** Agency receipt this came from, if uploaded. */
  receipt?: { dcNo?: string; date?: string; sn: number };
  addedAt: string;
}

export const pad5 = (n: number) => String(n).padStart(5, "0");
export const drawIdOfBundle = (b: Pick<Bundle, "slot" | "date">) => makeDrawId(SLOT_DEF[b.slot], b.date);
export const numbersIn = (b: Pick<Bundle, "from" | "to">): number[] => Array.from({ length: b.to - b.from + 1 }, (_, i) => b.from + i);
export const ticketsIn = (b: Pick<Bundle, "from" | "to" | "perNumber">) => (b.to - b.from + 1) * b.perNumber;
export const unsoldCount = (b: Pick<Bundle, "unsold">) => Object.values(b.unsold).reduce((s, n) => s + n, 0);
export const isExpiredBundle = (b: Pick<Bundle, "date">, today: string) => addDays(b.date, SELLER_KEEP_DAYS) <= today;

const prize = (id: TierId) => PRIZES.find((p) => p.id === id) ?? PRIZES[0];

export interface BundleWin {
  number: string;
  tierId: TierId;
  tierLabel: string;
  each: number;
  sold: number;
  unsold: number;
}

export interface BundleOutcome {
  bundle: Bundle;
  tickets: number;
  unsold: number;
  sold: number;
  cost: number;
  sales: number;
  /** Prize money on unsold tickets: it belongs to the shop. */
  unsoldPrizes: number;
  /** Prize money on tickets the shop sold: it belongs to the buyers. */
  soldPrizes: number;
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

/** Wins in a bundle, per number, split between sold and unsold tickets. */
export function bundleWins(b: Bundle, r: Result): { wins: BundleWin[]; firstToConfirm: BundleOutcome["firstToConfirm"] } {
  const wins: BundleWin[] = [];
  let firstToConfirm: BundleOutcome["firstToConfirm"] = null;
  const firsts = entries(r, "first").map(split).filter((x): x is { series: string | null; number: string } => !!x);
  const seconds = new Set(entries(r, "second").map((e) => split(e)?.number));
  const lower = (["third", "fourth", "fifth"] as const).map((id) => ({ id, last4: new Set(entries(r, id).map((e) => (split(e)?.number ?? "").slice(-4))) }));
  const add = (number: string, id: TierId, total: number, unsold: number) => {
    if (total <= 0) return;
    const u = Math.min(unsold, total);
    wins.push({ number, tierId: id, tierLabel: prize(id).label, each: prize(id).amount, sold: total - u, unsold: u });
  };
  for (const n of numbersIn(b)) {
    const num = pad5(n);
    const u = b.unsold[num] ?? 0;
    const top = firsts.find((f) => f.number === num);
    if (top) {
      if (!b.first) firstToConfirm = { number: num, series: top.series ?? "" };
      const held = !!b.first?.held;
      if (held) {
        const firstUnsold = b.first?.unsold ? 1 : 0;
        add(num, "first", 1, firstUnsold);
        add(num, "consolation", b.perNumber - 1, Math.max(0, u - firstUnsold));
      } else {
        add(num, "consolation", b.perNumber, u);
      }
      continue;
    }
    if (seconds.has(num)) {
      add(num, "second", b.perNumber, u);
      continue;
    }
    const hit = lower.find((t) => t.last4.has(num.slice(-4)));
    if (hit) add(num, hit.id, b.perNumber, u);
  }
  return { wins, firstToConfirm };
}

export function bundleOutcome(b: Bundle, r: Result | undefined): BundleOutcome {
  const tickets = ticketsIn(b);
  const unsold = Math.min(unsoldCount(b), tickets);
  const sold = tickets - unsold;
  const cost = round2(tickets * b.buyPrice);
  const sales = round2(sold * b.sellPrice);
  const { wins, firstToConfirm } = r ? bundleWins(b, r) : { wins: [], firstToConfirm: null };
  const unsoldPrizes = wins.reduce((s, w) => s + w.unsold * w.each, 0);
  const soldPrizes = wins.reduce((s, w) => s + w.sold * w.each, 0);
  return {
    bundle: b, tickets, unsold, sold, cost, sales, unsoldPrizes, soldPrizes,
    profit: round2(sales - cost + unsoldPrizes), wins, firstToConfirm,
    status: r ? "done" : "waiting", provisional: !!r && r.verification !== "verified"
  };
}

export interface ShopTotals {
  bundles: number;
  tickets: number;
  sold: number;
  unsold: number;
  cost: number;
  sales: number;
  unsoldPrizes: number;
  soldPrizes: number;
  profit: number;
  winningSold: number;
}

export function shopTotals(rows: BundleOutcome[]): ShopTotals {
  const t: ShopTotals = { bundles: rows.length, tickets: 0, sold: 0, unsold: 0, cost: 0, sales: 0, unsoldPrizes: 0, soldPrizes: 0, profit: 0, winningSold: 0 };
  for (const r of rows) {
    t.tickets += r.tickets; t.sold += r.sold; t.unsold += r.unsold; t.cost += r.cost; t.sales += r.sales;
    t.unsoldPrizes += r.unsoldPrizes; t.soldPrizes += r.soldPrizes; t.profit += r.profit;
    t.winningSold += r.wins.reduce((s, w) => s + w.sold, 0);
  }
  t.cost = round2(t.cost); t.sales = round2(t.sales); t.profit = round2(t.profit);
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
  if (!Number.isInteger(per) || per < 1 || per > 200) return "Series per number must be between 1 and 200.";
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
  const head = ["Draw date", "Draw", "Series", "Per number", "From", "To", "Tickets", "Unsold", "Sold", "Buy price", "Sell price", "Cost", "Sales", "Prizes on unsold", "Prizes on sold", "Profit", "Supplier", "Paid"];
  const q = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const lines = rows.map(({ bundle: b, ...r }) =>
    [b.date, b.slot.toUpperCase(), b.series, b.perNumber, pad5(b.from), pad5(b.to), r.tickets, r.unsold, r.sold, b.buyPrice, b.sellPrice, r.cost, r.sales, r.unsoldPrizes, r.soldPrizes, r.profit, b.supplier, b.paid === "credit" ? "On credit" : "Paid"].map(q).join(",")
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
}

export interface PartyBalance {
  kind: PartyKind;
  party: string;
  given: number;
  paid: number;
  /** Positive: the customer owes the shop, or the shop owes the supplier. */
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
    if (!p) map.set(k, (p = { kind, party: party.trim(), given: 0, paid: 0, balance: 0, last: date }));
    if (date > p.last) p.last = date;
    return p;
  };
  for (const e of entries) {
    const p = get(e.kind, e.party, e.date);
    if (e.type === "given") p.given += e.amount;
    else p.paid += e.amount;
  }
  for (const b of bundles) {
    if (b.paid !== "credit") continue;
    get("supplier", b.supplier, b.date).given += round2(ticketsIn(b) * b.buyPrice);
  }
  for (const p of map.values()) {
    p.given = round2(p.given);
    p.paid = round2(p.paid);
    p.balance = round2(p.given - p.paid);
  }
  return [...map.values()].sort((a, b) => b.balance - a.balance || a.party.localeCompare(b.party));
}

export function parseAmount(raw: string): number | null {
  const n = Number(raw.replace(/[,₹\s]/g, ""));
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? round2(n) : null;
}
