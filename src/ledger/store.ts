import { useSyncExternalStore } from "react";
import { isExpired, type LedgerEntry, type PrizeTable } from "./domain";

/** Ledger entries and the prize table live only in this browser's storage. Nothing is sent to a server. */
const ENTRIES_KEY = "dd.ledger.v1";
const PRIZES_KEY = "dd.ledger.prizes.v1";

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

function isEntry(x: unknown): x is LedgerEntry {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" && typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.drawDef === "string" &&
    typeof o.series === "string" && typeof o.from === "string" && /^\d{4,6}$/.test(o.from) && typeof o.count === "number" &&
    typeof o.price === "number" && typeof o.counter === "string" && typeof o.addedAt === "string"
  );
}

export class LedgerStore {
  private entries: LedgerEntry[];
  private prizes: PrizeTable;
  private listeners = new Set<() => void>();
  constructor(private storage: Storage = openStorage()) {
    this.entries = this.readEntries();
    this.prizes = this.readPrizes();
  }
  private readEntries(): LedgerEntry[] {
    try {
      const raw = JSON.parse(this.storage.getItem(ENTRIES_KEY) ?? "[]") as unknown;
      return Array.isArray(raw) ? raw.filter(isEntry) : [];
    } catch {
      return [];
    }
  }
  private readPrizes(): PrizeTable {
    try {
      const raw = JSON.parse(this.storage.getItem(PRIZES_KEY) ?? "{}") as unknown;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 0)) as PrizeTable;
    } catch {
      return {};
    }
  }
  private emit() {
    this.listeners.forEach((l) => l());
  }
  private writeEntries(next: LedgerEntry[]) {
    this.entries = next;
    if (next.length) this.storage.setItem(ENTRIES_KEY, JSON.stringify(next));
    else this.storage.removeItem(ENTRIES_KEY);
    this.emit();
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getEntries = () => this.entries;
  getPrizes = () => this.prizes;
  add(e: LedgerEntry) {
    this.writeEntries([e, ...this.entries]);
  }
  remove(id: string) {
    this.writeEntries(this.entries.filter((e) => e.id !== id));
  }
  /** Deletes entries whose draw was 45 or more days before `today`. Returns how many went. */
  purge(today: string): number {
    const keep = this.entries.filter((e) => !isExpired(e, today));
    const gone = this.entries.length - keep.length;
    if (gone) this.writeEntries(keep);
    return gone;
  }
  setPrizes(next: PrizeTable) {
    this.prizes = next;
    this.storage.setItem(PRIZES_KEY, JSON.stringify(next));
    this.emit();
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

export function usePrizeTable(): PrizeTable {
  const s = ledgerStore();
  return useSyncExternalStore(s.subscribe, s.getPrizes, s.getPrizes);
}
