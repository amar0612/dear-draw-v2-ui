import { useEffect, useLayoutEffect } from "react";
import { premiumStore, usePremium } from "./store";

/**
 * A shop opens only when its seller taps Go live. It closes when they go
 * offline, lose the internet, turn off location, or close or reload the app.
 */

/** This page is the one that opened the shop, so closing this page closes it. */
let openedHere = false;

export function goLive() {
  openedHere = true;
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: true, hasOpened: true, closedNote: null } }));
}

export function closeShop(note: string | null = null) {
  openedHere = false;
  if (!premiumStore().get().seller.sharing) return;
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: false, closedNote: note } }));
}

/**
 * A freshly opened app starts with the shop closed (the store sees to that).
 * If the seller has it open in another tab, that tab answers here and this one
 * shows it open too. No answer means the app was closed, so the shop stays shut.
 */
export function watchOtherTabs(): () => void {
  if (typeof BroadcastChannel === "undefined") return () => undefined;
  const ch = new BroadcastChannel("dd.shop");
  ch.onmessage = (e: MessageEvent) => {
    if (e.data === "open?" && openedHere && premiumStore().get().seller.sharing) ch.postMessage("open");
    if (e.data === "open") premiumStore().reload();
  };
  ch.postMessage("open?");
  return () => ch.close();
}

/** Runs on every page, so the shop closes wherever in the app the seller is. */
export function useShopOpen() {
  const { sharing } = usePremium().seller;

  // Before the first paint, so there is no moment when the shop can be opened but not closed.
  useLayoutEffect(() => {
    const leaving = () => { if (openedHere) closeShop(); };
    window.addEventListener("pagehide", leaving);
    return () => window.removeEventListener("pagehide", leaving);
  }, []);

  useEffect(() => watchOtherTabs(), []);

  useEffect(() => {
    // Only the page that opened the shop minds it: another tab closing must not shut it.
    if (!sharing || !openedHere) return;
    let dead = false;
    let watch: number | null = null;
    let perm: PermissionStatus | null = null;
    let found = false;
    const offline = () => closeShop("Your shop closed because the internet dropped. Tap Go live when you are back online.");
    const noPlace = () => closeShop("Your shop closed because location was turned off. Turn it on and tap Go live.");
    window.addEventListener("offline", offline);
    if (navigator.onLine === false) offline();
    try {
      navigator.permissions?.query({ name: "geolocation" }).then((p) => {
        if (dead) return;
        perm = p;
        const start = () => {
          if (p.state !== "granted" || watch !== null || !navigator.geolocation) return;
          watch = navigator.geolocation.watchPosition(() => { found = true; }, (e) => { if (e.code === 1 || (e.code === 2 && found)) noPlace(); }, { maximumAge: 60_000, timeout: 60_000 });
        };
        // Location that was never allowed does not stop a seller who put the shop on the map by hand.
        p.onchange = () => { if (p.state === "denied") noPlace(); else start(); };
        start();
      }).catch(() => undefined);
    } catch {
      // permissions not supported: nothing to watch
    }
    return () => {
      dead = true;
      window.removeEventListener("offline", offline);
      if (perm) perm.onchange = null;
      if (watch !== null) navigator.geolocation.clearWatch(watch);
    };
  }, [sharing]);
}
