import { useSyncExternalStore } from "react";
import type { Bundle } from "../../seller/domain";
import { drawInstant, istDate } from "../draws";

/** The draws whose summary this phone has already been shown. Only the last one matters. */
const KEY = "dd.seller.draw-seen";
let kept: string | null = null;
/** Set by signing in: the desk then offers to open the shop, once. */
let openAsk = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
const seen = () => { try { return localStorage.getItem(KEY) ?? kept; } catch { return kept; } };

export function markDrawSeen(key: string) {
  if (seen() === key) return;
  kept = key;
  try { localStorage.setItem(KEY, key); } catch { /* Storage is blocked: remembered until the page closes. */ }
  tell();
}

/** Signing in brings the last summary back, and then the offer to open the shop. */
export function greetSeller() {
  kept = null;
  try { localStorage.removeItem(KEY); } catch { /* nothing was stored */ }
  openAsk = true;
  tell();
}
export function endGreeting() { openAsk = false; tell(); }
export const useGreeting = () => useSyncExternalStore(subscribe, () => openAsk, () => false);

/** Today's draws that are over, newest first, while the last one has not been shown. */
export function useDrawCall(bundles: Bundle[], now: number): Bundle[] {
  const last = useSyncExternalStore(subscribe, seen, () => null);
  const today = istDate(now);
  const over = bundles.filter((b) => b.date === today && drawInstant(b.date, b.slot) <= now).sort((a, b) => drawInstant(b.date, b.slot) - drawInstant(a.date, a.slot));
  return over[0] && last !== `${over[0].date}|${over[0].slot}` ? over : [];
}
