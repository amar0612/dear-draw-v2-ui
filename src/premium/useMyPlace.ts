import { useEffect, useState } from "react";
import { distKm, fromLngLat, WORLD_KM, type Pt } from "./geo";
import { gpsAllowed } from "./gpsAllowed";
import { arrive, type Hold } from "./myPlace";
import { premiumStore, usePremium, type PremiumState } from "./store";
import { DEMO_HOME } from "./world";

export type PlaceState = "off" | "finding" | "on" | "demo" | "blocked" | "preview" | "none" | "away" | "held";

/** Some browsers never answer (a blocked frame, a dismissed prompt), so say so after this. */
const GIVE_UP_MS = 15_000;
const MOVED_KM = 0.03;
/** Often enough that the day's record says when the customer was last here. */
const NOTE_MS = 60_000;

const setCustomer = (patch: Partial<PremiumState["customer"]>) => premiumStore().update((s) => ({ ...s, customer: { ...s.customer, ...patch } }));

export const demoPlace = () => setCustomer({ home: DEMO_HOME, place: "demo" });
export const placeOff = () => setCustomer({ home: null, place: null });
export const placeOn = () => setCustomer({ home: null, place: "gps" });

/**
 * The customer's own place, followed by the phone's GPS while this page is on
 * the screen. Locating costs nothing; it stops when the page is left or hidden.
 */
export function useMyPlace(): { state: PlaceState; hold: Hold | null } {
  const { place, home } = usePremium().customer;
  const [found, setFound] = useState<{ state: PlaceState; hold: Hold | null }>({ state: "finding", hold: null });

  useEffect(() => {
    if (place !== "gps") return;
    let watch: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let noted = 0;
    const lost = (state: PlaceState) => {
      clearTimeout(timer);
      if (premiumStore().get().customer.home) setCustomer({ home: null });
      setFound({ state, hold: null });
    };
    const stop = () => {
      clearTimeout(timer);
      if (watch !== null) navigator.geolocation.clearWatch(watch);
      watch = null;
    };
    const at = (p: Pt) => {
      clearTimeout(timer);
      const now = Date.now();
      const { home: before, visits = [] } = premiumStore().get().customer;
      if (before && distKm(before, p) < MOVED_KM && now - noted < NOTE_MS) return;
      noted = now;
      const next = arrive(visits, p, now);
      const away = p.x < 0 || p.y < 0 || p.x > WORLD_KM || p.y > WORLD_KM;
      setCustomer({ home: next.hold || away ? null : p, visits: next.visits });
      setFound({ state: next.hold ? "held" : away ? "away" : "on", hold: next.hold });
    };
    const start = () => {
      if (watch !== null) return;
      if (!gpsAllowed()) return lost("preview");
      if (!navigator.geolocation) return lost("none");
      timer = setTimeout(() => lost("none"), GIVE_UP_MS);
      watch = navigator.geolocation.watchPosition(
        (pos) => at(fromLngLat(pos.coords.longitude, pos.coords.latitude)),
        // A lost signal keeps the last place; a refusal does not.
        (e) => { if (e.code === 1) { stop(); lost("blocked"); } else if (!premiumStore().get().customer.home) lost("none"); },
        { enableHighAccuracy: true, maximumAge: 20_000, timeout: GIVE_UP_MS }
      );
    };
    const seen = () => (document.hidden ? stop() : start());
    const begin = setTimeout(() => { setFound({ state: "finding", hold: null }); seen(); });
    document.addEventListener("visibilitychange", seen);
    return () => { clearTimeout(begin); stop(); document.removeEventListener("visibilitychange", seen); };
  }, [place]);

  if (place === "demo" && home) return { state: "demo", hold: null };
  // A place set without GPS or the demo button (tests) counts as on.
  if (place !== "gps") return { state: home ? "on" : "off", hold: null };
  return found;
}
