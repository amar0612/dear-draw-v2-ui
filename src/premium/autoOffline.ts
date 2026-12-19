import { useEffect, useState } from "react";
import { premiumStore } from "./store";

/**
 * Takes the shop offline when the seller loses the internet or turns off
 * location, so customers are never shown a shop that cannot be reached.
 */
export function useAutoOffline(): { note: string | null; clear: () => void } {
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    let dead = false;
    let watch: number | null = null;
    let perm: PermissionStatus | null = null;
    const off = (msg: string) => {
      if (!premiumStore().get().seller.sharing) return;
      premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: false } }));
      if (!dead) setNote(msg);
    };
    const onOffline = () => off("You went offline because the internet connection dropped. Tap Go live when you are back online.");
    const locMsg = "You went offline because location was turned off. Turn it on and tap Go live.";
    window.addEventListener("offline", onOffline);
    if (typeof navigator !== "undefined" && navigator.onLine === false) onOffline();
    try {
      navigator.permissions
        ?.query({ name: "geolocation" })
        .then((s) => {
          if (dead) return;
          perm = s;
          const check = () => {
            if (s.state === "denied") off(locMsg);
            else if (s.state === "granted" && watch === null && navigator.geolocation) {
              watch = navigator.geolocation.watchPosition(
                () => undefined,
                (e) => {
                  if (e.code === 1 || e.code === 2) off(locMsg);
                },
                { maximumAge: 60_000, timeout: 60_000 }
              );
            }
          };
          s.onchange = check;
          check();
        })
        .catch(() => undefined);
    } catch {
      // permissions API missing: nothing to watch
    }
    return () => {
      dead = true;
      window.removeEventListener("offline", onOffline);
      if (perm) perm.onchange = null;
      if (watch !== null) navigator.geolocation.clearWatch(watch);
    };
  }, []);
  return { note, clear: () => setNote(null) };
}
