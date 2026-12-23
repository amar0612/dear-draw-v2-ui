/**
 * Positions on the demo map, in kilometres east (x) and south (y) of its
 * top-left corner. The demo area is a 120 km square over Cooch Behar
 * district, West Bengal; toLngLat places it on the real map.
 */
export interface Pt {
  x: number;
  y: number;
}

export const WORLD_KM = 120;
/** The free view: shops within this distance are shown in full. */
export const FREE_RADIUS_KM = 5;

export function distKm(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

/** Small deterministic random generator, so the demo world is the same on every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Top-left corner of the demo area, and kilometres per degree there. */
const ORIGIN = { lat: 26.6, lng: 88.7 };
const KM_PER_LAT = 110.57;
const KM_PER_LNG = 111.32 * Math.cos((26.1 * Math.PI) / 180);

/** The demo area's corners as [west, south, east, north], for limiting the map. */
export function areaBounds(marginKm = 15): [number, number, number, number] {
  const [w, n] = toLngLat({ x: -marginKm, y: -marginKm });
  const [e, s] = toLngLat({ x: WORLD_KM + marginKm, y: WORLD_KM + marginKm });
  return [w, s, e, n];
}

export function toLngLat(p: Pt): [number, number] {
  return [ORIGIN.lng + p.x / KM_PER_LNG, ORIGIN.lat - p.y / KM_PER_LAT];
}

export function fromLngLat(lng: number, lat: number): Pt {
  return { x: (lng - ORIGIN.lng) * KM_PER_LNG, y: (ORIGIN.lat - lat) * KM_PER_LAT };
}

/**
 * Opens the way to a shop in Google Maps, the app or the website, without a
 * key. The place is rounded to about 100 m, as every public shop position
 * is, and the customer's own position is left out: Google asks for it itself.
 */
export function directionsUrl(p: Pt): string {
  const [lng, lat] = toLngLat(p);
  return `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: `${lat.toFixed(3)},${lng.toFixed(3)}` })}`;
}

/** A circle on the map, as a ring of [lng, lat] points. */
export function circleRing(c: Pt, radiusKm: number, steps = 72): [number, number][] {
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ring.push(toLngLat({ x: c.x + Math.cos(a) * radiusKm, y: c.y + Math.sin(a) * radiusKm }));
  }
  return ring;
}
