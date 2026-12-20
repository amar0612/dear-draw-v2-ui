import { useEffect, useSyncExternalStore } from "react";
import { drawIdOf, formatRupees, ticketLabel, type EntryOutcome } from "./domain";
import { settingsStore, useLedgerSettings } from "./settings";

/**
 * Announces new wins found in the ledger: an in-app banner always, and a
 * phone notification when the person turned win alerts on and allowed them.
 *
 * This runs while the app is open or in the background. Alerts with the app
 * fully closed need server push, which comes with sign-in.
 */
export const winKey = (r: EntryOutcome) => `${drawIdOf(r.entry)}|${r.entry.id}|${r.won}`;

export function winMessage(r: EntryOutcome, drawName: string): string {
  const top = r.wins[0];
  return `${ticketLabel(r.entry)} won ${formatRupees(r.won)} in ${drawName}${top ? ` (${top.tierLabel})` : ""}${r.provisional ? ". Result is provisional." : "."}`;
}

export type NotifySupport = "ok" | "unsupported" | "blocked" | "ask";

export function notifySupport(): NotifySupport {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  try {
    if (window.self !== window.top) return "unsupported";
  } catch {
    return "unsupported";
  }
  const p = Notification.permission;
  return p === "granted" ? "ok" : p === "denied" ? "blocked" : "ask";
}

async function show(title: string, body: string) {
  if (notifySupport() !== "ok") return;
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, { body, tag: `dd-win-${body}`, icon: "/icons/icon-192.png" });
    else new Notification(title, { body });
  } catch {
    /* Notifications are best effort; the in-app banner still shows. */
  }
}

/** New-win messages shown at the top of the ledger until dismissed (this visit only). */
let bannerLines: string[] = [];
const bannerListeners = new Set<() => void>();
function setBannerLines(next: string[]) {
  bannerLines = next;
  bannerListeners.forEach((l) => l());
}
const subscribeBanner = (l: () => void) => {
  bannerListeners.add(l);
  return () => void bannerListeners.delete(l);
};
const getBanner = () => bannerLines;

/**
 * Watches the ledger outcomes. The first time it runs on a phone it only
 * records the wins already there, so old wins are not announced.
 */
export function useWinAlerts(rows: EntryOutcome[], drawName: (id: string) => string, ready: boolean): { banner: string[]; dismiss: () => void } {
  const settings = useLedgerSettings();
  const banner = useSyncExternalStore(subscribeBanner, getBanner, getBanner);
  useEffect(() => {
    if (!ready) return;
    const store = settingsStore();
    const won = rows.filter((r) => r.status === "won");
    const fresh = won.filter((r) => !store.wasNotified(winKey(r)));
    const first = !store.wasNotified("init");
    store.markNotified([...fresh.map(winKey), ...(first ? ["init"] : [])]);
    if (first || !fresh.length) return;
    const lines = fresh.map((r) => winMessage(r, drawName(r.entry.drawDef)));
    setBannerLines([...lines, ...bannerLines].slice(0, 5));
    if (settings.winAlerts) {
      const total = fresh.reduce((s, r) => s + r.won, 0);
      void show(fresh.length === 1 ? "Your ticket won" : `${fresh.length} tickets won ${formatRupees(total)}`, lines.join("\n"));
    }
  }, [rows, ready, settings.winAlerts, drawName]);
  return { banner, dismiss: () => setBannerLines([]) };
}
