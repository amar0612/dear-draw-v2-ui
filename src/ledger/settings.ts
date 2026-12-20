import { useSyncExternalStore } from "react";
import { round2 } from "./domain";

/**
 * Ledger preferences, kept on this phone only: spending limits and win alerts.
 * Limits are off until the person sets them.
 */
export interface LedgerSettings {
  /** Daily spending limit in rupees, or null when off. */
  daily: number | null;
  /** Monthly spending limit in rupees, or null when off. */
  monthly: number | null;
  /** Show a phone notification when a ticket wins. */
  winAlerts: boolean;
}

const KEY = "dd.ledger.settings.v1";
const NOTIFIED_KEY = "dd.ledger.notified.v1";
export const DEFAULT_SETTINGS: LedgerSettings = { daily: null, monthly: null, winAlerts: false };
export const LIMIT_MAX = 10_000_000;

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

const limit = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x > 0 && x <= LIMIT_MAX ? round2(x) : null);

export function parseSettings(raw: string | null): LedgerSettings {
  try {
    const o = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    return { daily: limit(o.daily), monthly: limit(o.monthly), winAlerts: o.winAlerts === true };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Reads a limit typed by the person: empty means off. Returns an error message when invalid. */
export function parseLimit(text: string): number | null | string {
  const t = text.trim().replace(/[,₹\s]/g, "");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0 || n > LIMIT_MAX) return "Enter an amount in rupees, or leave it empty to turn the limit off.";
  return round2(n);
}

export class SettingsStore {
  private value: LedgerSettings;
  private notified: Set<string>;
  private listeners = new Set<() => void>();
  constructor(private storage: Storage = openStorage()) {
    this.value = parseSettings(storage.getItem(KEY));
    let list: unknown = [];
    try { list = JSON.parse(storage.getItem(NOTIFIED_KEY) ?? "[]"); } catch { /* start empty */ }
    this.notified = new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(-500) : []);
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  get = () => this.value;
  set(patch: Partial<LedgerSettings>) {
    this.value = { ...this.value, ...patch };
    this.storage.setItem(KEY, JSON.stringify(this.value));
    this.listeners.forEach((l) => l());
  }
  /** Win keys already announced, so each win is announced once. */
  wasNotified = (key: string) => this.notified.has(key);
  markNotified(keys: string[]) {
    if (!keys.length) return;
    keys.forEach((k) => this.notified.add(k));
    this.storage.setItem(NOTIFIED_KEY, JSON.stringify([...this.notified].slice(-500)));
  }
}

let shared: SettingsStore | null = null;
export function settingsStore(): SettingsStore {
  shared ??= new SettingsStore();
  return shared;
}

export function useLedgerSettings(): LedgerSettings {
  const s = settingsStore();
  return useSyncExternalStore(s.subscribe, s.get, s.get);
}

export interface LimitStatus {
  limit: number;
  spent: number;
  left: number;
  /** Share of the limit used, 0 to 1 (capped). */
  used: number;
  over: boolean;
}

export function limitStatus(limitValue: number | null, spent: number): LimitStatus | null {
  if (!limitValue) return null;
  const left = round2(limitValue - spent);
  return { limit: limitValue, spent, left, used: Math.min(1, spent / limitValue), over: spent > limitValue };
}
