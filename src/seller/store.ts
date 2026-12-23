import { useSyncExternalStore } from "react";
import { carryForward, isExpiredBundle, type Bundle, type CreditEntry, type Edit } from "./domain";
import type { Change } from "../account/client";
import type { Op } from "./edits";

/** The shop ledger lives only in this browser's storage. Nothing is sent to a server. */
const KEY = "dd.shop.ledger.v1";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/** A change to a locked day. Nothing happens until the admin says yes. */
export interface ChangeRequest {
  id: string;
  at: string;
  /** Missing on a request brought back from the online backup: the server works that one out. */
  op?: Op;
  /** The records as they would be, for the server. */
  changes?: Change[];
  /** What it would change, as it was when the seller asked. */
  edits: Edit[];
  why?: string;
  status: "waiting" | "approved" | "declined";
  reason?: string;
  answeredAt?: string;
  /** In the practice office: the records before and after a yes, so the super admin can take it back. */
  undo?: { before: Change[]; after: Change[] };
}

export interface ShopLedger {
  bundles: Bundle[];
  credit: CreditEntry[];
  /** Every change made in the ledger, newest first. */
  history: Edit[];
  /** Changes to locked days the seller has asked the admin for, newest first. */
  requests: ChangeRequest[];
}

const EMPTY: ShopLedger = { bundles: [], credit: [], history: [], requests: [] };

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
    (o.paidSoFar === undefined || isNum(o.paidSoFar)) &&
    (o.collected === undefined || (Array.isArray(o.collected) && o.collected.every((k) => typeof k === "string"))) &&
    isCounts(o.cashed) && (o.winners === undefined || (!!o.winners && typeof o.winners === "object" && Object.entries(o.winners).every(([k, v]) => /^\d{5}$/.test(k) && typeof v === "string"))) && isCounts(o.cashBack) && (o.remindAt === undefined || isDate(o.remindAt)) &&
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
    (o.type === "given" || o.type === "paid") && isNum(o.amount) && typeof o.addedAt === "string" && (o.note === undefined || typeof o.note === "string") &&
    (o.settled === undefined || isNum(o.settled)) && (o.remindAt === undefined || isDate(o.remindAt))
  );
}

const isEdit = (x: unknown): x is Edit => !!x && typeof x === "object" && ["id", "at", "item", "label", "field", "from", "to"].every((k) => typeof (x as Record<string, unknown>)[k] === "string");
const isRequest = (x: unknown): x is ChangeRequest => {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.at === "string" && (o.op === undefined || (!!o.op && typeof o.op === "object")) && Array.isArray(o.edits) && o.edits.length > 0 && o.edits.every(isEdit) && ["waiting", "approved", "declined"].includes(o.status as string);
};
const isCounts = (x: unknown) => x === undefined || (!!x && typeof x === "object" && Object.values(x).every((v) => Number.isInteger(v) && (v as number) >= 0));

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
        credit: Array.isArray(raw.credit) ? raw.credit.filter(isCredit) : [],
        history: Array.isArray(raw.history) ? raw.history.filter(isEdit) : [],
        requests: Array.isArray(raw.requests) ? raw.requests.filter(isRequest) : []
      };
    } catch {
      return EMPTY;
    }
  }
  private write(next: ShopLedger) {
    this.state = next;
    if (next.bundles.length || next.credit.length || next.history.length || next.requests.length) this.storage.setItem(KEY, JSON.stringify(next));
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
  /** Makes a change and writes it in the history in one go, so there is never one without the other. */
  edit(edits: Edit[], fn: (s: ShopLedger) => ShopLedger = (s) => s) {
    if (edits.length) this.write({ ...fn(this.state), history: [...edits, ...this.state.history] });
  }
  /** Changes what does not need a line in the history: reminders and requests. */
  patch(fn: (s: ShopLedger) => ShopLedger) {
    this.write(fn(this.state));
  }
  /** Replaces demo sample data (ids starting with `prefix`), with everything written about it. */
  replaceSample(prefix: string, next: ShopLedger) {
    const own = <T,>(xs: T[], id: (x: T) => string | undefined) => xs.filter((x) => !(id(x) ?? "").startsWith(prefix));
    this.write({
      history: [...own(this.state.history, (e) => e.item), ...next.history].sort((a, b) => b.at.localeCompare(a.at)),
      bundles: [...next.bundles, ...own(this.state.bundles, (b) => b.id)],
      credit: [...next.credit, ...own(this.state.credit, (e) => e.id)],
      requests: [...next.requests, ...own(this.state.requests, (r) => r.edits[0]?.item)]
    });
  }
  /** Deletes bundles whose draw was 90 or more days before `today`. Money still owed on them stays in the credit book. */
  purge(today: string): number {
    const keep = this.state.bundles.filter((b) => !isExpiredBundle(b, today));
    const gone = this.state.bundles.length - keep.length;
    if (gone) this.write({ ...this.state, bundles: keep, credit: carryForward(this.state.bundles.filter((b) => isExpiredBundle(b, today)), this.state.credit, new Date().toISOString()) });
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
