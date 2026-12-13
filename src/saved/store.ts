import { useSyncExternalStore } from "react";
import { MAX_KEEP_MS, type SavedAlert, type SavedNumber } from "../domain/saved";

/** Saved numbers live only in this browser's storage. Nothing is sent to a server. */
const KEY = "dd.saved.v1";

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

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

function isSaved(x: unknown): x is SavedNumber {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && typeof o.value === "string" && typeof o.draws === "string" && typeof o.savedAt === "string" && typeof o.until === "string" && Array.isArray(o.notified) && (o.store === undefined || typeof o.store === "string");
}

/** Items saved before the 48-hour limit are cut down to it. */
function clamp(i: SavedNumber): SavedNumber {
  const cap = new Date(Date.parse(i.savedAt) + MAX_KEEP_MS).toISOString();
  return { ...i, duration: i.duration === "next" || i.duration === "1d" ? i.duration : "2d", until: i.until > cap ? cap : i.until };
}

export class SavedStore {
  private items: SavedNumber[];
  private listeners = new Set<() => void>();
  constructor(private storage: Storage = openStorage()) {
    this.items = this.read();
  }
  private read(): SavedNumber[] {
    try {
      const raw = JSON.parse(this.storage.getItem(KEY) ?? "[]") as unknown;
      return Array.isArray(raw) ? raw.filter(isSaved).map(clamp) : [];
    } catch {
      return [];
    }
  }
  private write(next: SavedNumber[]) {
    this.items = next;
    if (next.length) this.storage.setItem(KEY, JSON.stringify(next));
    else this.storage.removeItem(KEY);
    this.listeners.forEach((l) => l());
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getSnapshot = () => this.items;
  add(item: SavedNumber) {
    this.write([item, ...this.items.filter((i) => !(i.value === item.value && i.draws === item.draws))]);
  }
  remove(id: string) {
    this.write(this.items.filter((i) => i.id !== id));
  }
  removeMany(ids: string[]) {
    if (ids.length) this.write(this.items.filter((i) => !ids.includes(i.id)));
  }
  markNotified(pairs: { id: string; drawId: string }[]) {
    if (!pairs.length) return;
    this.write(this.items.map((i) => {
      const add = pairs.filter((p) => p.id === i.id && !i.notified.includes(p.drawId)).map((p) => p.drawId);
      return add.length ? { ...i, notified: [...i.notified, ...add] } : i;
    }));
  }
}

let shared: SavedStore | null = null;
export function savedStore(): SavedStore {
  shared ??= new SavedStore();
  return shared;
}
/** For tests: start each test from an empty store. */
export function resetSavedStore(storage?: Storage) {
  shared = new SavedStore(storage ?? { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
}

export function useSavedNumbers(): SavedNumber[] {
  const s = savedStore();
  return useSyncExternalStore(s.subscribe, s.getSnapshot, s.getSnapshot);
}

/** The latest saved-number announcement shown on the page. */
let toast: SavedAlert | null = null;
const toastListeners = new Set<() => void>();
export const toastStore = {
  show(t: SavedAlert | null) {
    toast = t;
    toastListeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    toastListeners.add(l);
    return () => void toastListeners.delete(l);
  },
  get: () => toast
};
export function useSavedToast(): SavedAlert | null {
  return useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.get);
}
