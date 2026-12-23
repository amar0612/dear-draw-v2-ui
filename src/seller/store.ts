import { useSyncExternalStore } from "react";
import { carryForward, isExpiredBundle, type Bundle, type CreditEntry } from "./domain";

/** The shop ledger lives only in this browser's storage. Nothing is sent to a server. */
const KEY = "dd.shop.ledger.v1";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export interface ShopLedger {
  bundles: Bundle[];
  credit: CreditEntry[];
}

const EMPTY: ShopLedger = { bundles: [], credit: [] };

function openStorage(): Storage {
  try {
    const s = window.localStorage;
    s.getItem(KEY);
    return s;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

const isDate = (x: unknown) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isNum = (x: unknown, min = 0) => typeof x === "number" && Number.isFinite(x) && x >= min;

export function isBundle(x: unknown): x is Bundle {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  const unsoldOk =
    !!o.unsold && typeof o.unsold === "object" &&
    Object.entries(o.unsold as Record<string, unknown>).every(([k, v]) => /^\d{5}$/.test(k) && Number.isInteger(v) && (v as number) >= 1);
  return (
    typeof o.id === "string" && isDate(o.date) && (o.slot === "1pm" || o.slot === "6pm" || o.slot === "8pm") &&
    typeof o.series === "string" && Number.isInteger(o.perNumber) && (o.perNumber as number) >= 1 &&
    Number.isInteger(o.from) && Number.isInteger(o.to) && (o.to as number) >= (o.from as number) &&
    isNum(o.buyPrice) && isNum(o.sellPrice) && typeof o.supplier === "string" && (o.paid === "now" || o.paid === "credit") &&
    unsoldOk && typeof o.addedAt === "string" &&
    (o.unsoldAt === undefined || typeof o.unsoldAt === "string") &&
    (o.returned === undefined || (!!o.returned && typeof o.returned === "object" && Object.entries(o.returned as Record<string, unknown>).every(([k, v]) => /^\d{5}$/.test(k) && Number.isInteger(v) && (v as number) >= 1))) &&
    (o.returnedAt === undefined || typeof o.returnedAt === "string") &&
    (o.refundPrice === undefined || isNum(o.refundPrice)) &&
    (o.refundReceived === undefined || typeof o.refundReceived === "boolean") &&
    (o.deskId === undefined || typeof o.deskId === "string") &&
    (o.receipt === undefined || (typeof o.receipt === "object" && o.receipt !== null && Number.isInteger((o.receipt as { sn?: unknown }).sn))) &&
    (o.first === undefined || (typeof o.first === "object" && o.first !== null && typeof (o.first as { held?: unknown }).held === "boolean"))
  );
}

export function isCredit(x: unknown): x is CreditEntry {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" && (o.kind === "customer" || o.kind === "supplier") && typeof o.party === "string" && isDate(o.date) &&
    (o.type === "given" || o.type === "paid") && isNum(o.amount) && typeof o.addedAt === "string" && (o.note === undefined || typeof o.note === "string")
  );
}

export class ShopLedgerStore {
  private state: ShopLedger;
  private listeners = new Set<() => void>();
  constructor(private storage: Storage = openStorage()) {
    this.state = this.read();
  }
  private read(): ShopLedger {
    try {
      const raw = JSON.parse(this.storage.getItem(KEY) ?? "null") as Partial<ShopLedger> | null;
      if (!raw || typeof raw !== "object") return EMPTY;
      return {
        bundles: Array.isArray(raw.bundles) ? raw.bundles.filter(isBundle) : [],
        credit: Array.isArray(raw.credit) ? raw.credit.filter(isCredit) : []
      };
    } catch {
      return EMPTY;
    }
  }
  private write(next: ShopLedger) {
    this.state = next;
    if (next.bundles.length || next.credit.length) this.storage.setItem(KEY, JSON.stringify(next));
    else this.storage.removeItem(KEY);
    this.listeners.forEach((l) => l());
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  get = () => this.state;
  addBundles(bs: Bundle[]) {
    this.write({ ...this.state, bundles: [...bs, ...this.state.bundles] });
  }
  updateBundle(id: string, fn: (b: Bundle) => Bundle) {
    this.write({ ...this.state, bundles: this.state.bundles.map((b) => (b.id === id ? fn(b) : b)) });
  }
  removeBundle(id: string) {
    this.write({ ...this.state, bundles: this.state.bundles.filter((b) => b.id !== id) });
  }
  addCredit(e: CreditEntry) {
    this.write({ ...this.state, credit: [e, ...this.state.credit] });
  }
  updateCredit(id: string, fn: (e: CreditEntry) => CreditEntry) {
    this.write({ ...this.state, credit: this.state.credit.map((e) => (e.id === id ? fn(e) : e)) });
  }
  removeCredit(id: string) {
    this.write({ ...this.state, credit: this.state.credit.filter((e) => e.id !== id) });
  }
  /** Replaces demo sample data (ids starting with `prefix`). */
  replaceSample(prefix: string, next: ShopLedger) {
    this.write({
      bundles: [...next.bundles, ...this.state.bundles.filter((b) => !b.id.startsWith(prefix))],
      credit: [...next.credit, ...this.state.credit.filter((e) => !e.id.startsWith(prefix))]
    });
  }
  /** Deletes bundles whose draw was 45 or more days before `today`. Money still owed on them stays in the credit book. */
  purge(today: string): number {
    const keep = this.state.bundles.filter((b) => !isExpiredBundle(b, today));
    const gone = this.state.bundles.length - keep.length;
    if (gone) this.write({ bundles: keep, credit: carryForward(this.state.bundles.filter((b) => isExpiredBundle(b, today)), this.state.credit, new Date().toISOString()) });
    return gone;
  }
}

let shared: ShopLedgerStore | null = null;
export function shopLedgerStore(): ShopLedgerStore {
  shared ??= new ShopLedgerStore();
  return shared;
}

export function useShopLedger(): ShopLedger {
  const s = shopLedgerStore();
  return useSyncExternalStore(s.subscribe, s.get, s.get);
}
