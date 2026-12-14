/**
 * Positions on the demo map, in kilometres east (x) and south (y) of its
 * top-left corner. The demo area is a 60 km square over Dimapur and Kohima;
 * toLngLat places it on the real map.
 */
export interface Pt {
  x: number;
  y: number;
}

export const WORLD_KM = 60;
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
const ORIGIN = { lat: 25.98, lng: 93.62 };
const KM_PER_LAT = 110.57;
const KM_PER_LNG = 111.32 * Math.cos((25.83 * Math.PI) / 180);

export function toLngLat(p: Pt): [number, number] {
  return [ORIGIN.lng + p.x / KM_PER_LNG, ORIGIN.lat - p.y / KM_PER_LAT];
}

export function fromLngLat(lng: number, lat: number): Pt {
  return { x: (lng - ORIGIN.lng) * KM_PER_LNG, y: (ORIGIN.lat - lat) * KM_PER_LAT };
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
