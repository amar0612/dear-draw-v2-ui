import { useSyncExternalStore } from "react";
import { isExpired, type Dispute, type LedgerEntry } from "./domain";

/** Ledger entries live only in this browser's storage. Nothing is sent to a server. */
const ENTRIES_KEY = "dd.ledger.v2";
const OLD_KEYS = ["dd.ledger.v1", "dd.ledger.prizes.v1"];

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

function openStorage(): Storage {
  try {
    const s = window.localStorage;
    s.getItem(ENTRIES_KEY);
    return s;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

function isDispute(x: unknown): x is Dispute {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.reason === "string" && typeof o.note === "string" && typeof o.at === "string";
}

function isEntry(x: unknown): x is LedgerEntry {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" && typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.drawDef === "string" &&
    typeof o.series === "string" && typeof o.number === "string" && /^\d{5}$/.test(o.number) &&
    (o.serieses === undefined || (Array.isArray(o.serieses) && o.serieses.every((x) => typeof x === "string"))) &&
    typeof o.count === "number" && Number.isInteger(o.count) && o.count >= 1 &&
    typeof o.price === "number" && o.price >= 0 && typeof o.counter === "string" && typeof o.addedAt === "string" &&
    (o.dispute === undefined || isDispute(o.dispute)) &&
    (o.claimedAt === undefined || typeof o.claimedAt === "string")
  );
}

export class LedgerStore {
  private entries: LedgerEntry[];
  private listeners = new Set<() => void>();
  constructor(private storage: Storage = openStorage()) {
    OLD_KEYS.forEach((k) => storage.removeItem(k));
    this.entries = this.read();
  }
  private read(): LedgerEntry[] {
    try {
      const raw = JSON.parse(this.storage.getItem(ENTRIES_KEY) ?? "[]") as unknown;
      return Array.isArray(raw) ? raw.filter(isEntry) : [];
    } catch {
      return [];
    }
  }
  private write(next: LedgerEntry[]) {
    this.entries = next;
    if (next.length) this.storage.setItem(ENTRIES_KEY, JSON.stringify(next));
    else this.storage.removeItem(ENTRIES_KEY);
    this.listeners.forEach((l) => l());
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getEntries = () => this.entries;
  add(e: LedgerEntry) {
    this.write([e, ...this.entries]);
  }
  update(id: string, patch: Partial<Omit<LedgerEntry, "id" | "addedAt">>) {
    this.write(this.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }
  /** Removes the entries that match and adds `next` (used for demo sample tickets). */
  replaceWhere(match: (e: LedgerEntry) => boolean, next: LedgerEntry[]) {
    this.write([...next, ...this.entries.filter((e) => !match(e))]);
  }
  remove(id: string) {
    this.write(this.entries.filter((e) => e.id !== id));
  }
  /** Deletes entries whose draw was 45 or more days before `today`. Returns how many went. */
  purge(today: string): number {
    const keep = this.entries.filter((e) => !isExpired(e, today));
    const gone = this.entries.length - keep.length;
    if (gone) this.write(keep);
    return gone;
  }
}

let shared: LedgerStore | null = null;
export function ledgerStore(): LedgerStore {
  shared ??= new LedgerStore();
  return shared;
}

export function useLedgerEntries(): LedgerEntry[] {
  const s = ledgerStore();
  return useSyncExternalStore(s.subscribe, s.getEntries, s.getEntries);
}
