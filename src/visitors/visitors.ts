import { useSyncExternalStore } from "react";

/** The website's visitor counter (workers/visitors). Off without an address, and silent when it fails: results never depend on it. */
export interface Visitors { now: number; visits: number; today: number; since: string | null; again: number }

export const VISITORS_URL = import.meta.env.VITE_VISITORS_URL?.trim() ?? "";
const COUNTED = "dd.visit.day", STOPPED = "dd.visit.stop", TAB = "dd.visit.tab";
const listeners = new Set<() => void>();
let latest: Visitors | null = null;
let started = false;

const today = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10); // India's date, as the counter uses
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window: counted again next time */ } };
/** The same tab stays one viewer when refreshed. Random, and gone when the tab closes. */
function tabId(): string {
  try {
    const kept = sessionStorage.getItem(TAB);
    if (kept) return kept;
    const id = crypto.randomUUID();
    sessionStorage.setItem(TAB, id);
    return id;
  } catch { return crypto.randomUUID(); }
}
const isVisitors = (x: unknown): x is Visitors => typeof x === "object" && x !== null && ["now", "visits", "today", "again"].every((k) => Number.isFinite((x as Record<string, unknown>)[k]));

export async function askVisitors(url: string, init?: RequestInit): Promise<Visitors> {
  const r = await fetch(url, init);
  const body: unknown = r.ok ? await r.json() : null;
  if (!isVisitors(body)) throw new Error(`visitor counter: HTTP ${r.status}`);
  return body;
}

/** Counts this page once and keeps it "viewing" while it is on screen. */
export function startVisitors(url = VISITORS_URL): void {
  if (!url || started || typeof crypto.randomUUID !== "function") return;
  started = true;
  const id = tabId();
  let next = 0, busy = false;
  const call = async () => {
    if (busy || document.visibilityState !== "visible" || Date.now() < next || read(STOPPED) === today()) return;
    busy = true;
    const day = today();
    try {
      latest = await askVisitors(url, { method: "POST", body: read(COUNTED) === day ? id : `${id} first` });
      write(COUNTED, day);
      if (latest.again === 0) write(STOPPED, day);
      next = Date.now() + Math.max(60, latest.again) * 1000;
    } catch {
      latest = null;
      next = Date.now() + 600_000;
    }
    busy = false;
    for (const l of listeners) l();
  };
  void call();
  setInterval(() => void call(), 15_000);
  document.addEventListener("visibilitychange", () => void call());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useVisitors = () => useSyncExternalStore(subscribe, () => latest);
