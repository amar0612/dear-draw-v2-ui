import { distKm, FREE_RADIUS_KM, type Pt } from "./geo";

/**
 * Where the customer may look for free. The place comes from the phone's GPS
 * and cannot be moved by hand, or anyone could read the whole map town by town.
 * A phone can be made to lie about its place, so two rules slow that down. The
 * server applies the same rules (shopfront.arrive); these copies only explain them.
 */

/** A part of the map the customer was in, and when they were last there. */
export interface Visit { x: number; y: number; at: number }
export interface Hold { reason: "jump" | "areas"; until: number }

/** How many different areas are free in a day. */
export const AREAS_A_DAY = 3;
const DAY_MS = 86_400_000;
/** Faster than any road or train here: the place is made up, or badly wrong. */
export const TOP_SPEED_KMH = 150;
/** Places are kept to about 1 km, so distances are eased by that much. */
const EASE_KM = 1;

const rough = (n: number) => Math.round(n);

/** Checks a new place against today's visits, and notes it when it is allowed. */
export function arrive(visits: readonly Visit[], p: Pt, now: number): { visits: Visit[]; hold: Hold | null } {
  const today = visits.filter((v) => v.at > now - DAY_MS && v.at <= now);
  const last = today.reduce<Visit | null>((a, v) => (!a || v.at > a.at ? v : a), null);
  if (last) {
    const beyond = distKm(last, p) - FREE_RADIUS_KM - EASE_KM;
    const until = last.at + (beyond / TOP_SPEED_KMH) * 3_600_000;
    if (beyond > 0 && until > now) return { visits: today, hold: { reason: "jump", until } };
  }
  const [here] = today.filter((v) => distKm(v, p) <= FREE_RADIUS_KM + EASE_KM).sort((a, b) => distKm(a, p) - distKm(b, p));
  if (here) return { visits: today.map((v) => (v === here ? { ...v, at: now } : v)), hold: null };
  if (today.length >= AREAS_A_DAY) return { visits: today, hold: { reason: "areas", until: Math.min(...today.map((v) => v.at)) + DAY_MS } };
  return { visits: [...today, { x: rough(p.x), y: rough(p.y), at: now }], hold: null };
}
