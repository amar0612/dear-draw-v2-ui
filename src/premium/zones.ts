import { WORLD_KM, type Pt } from "./geo";

/**
 * Zones have no fixed size. The map is split into squares, and a square is
 * split again while it holds more than TARGET shops, down to a minimum size.
 * So a zone is large where shops are few (villages) and small where they are
 * many (towns). Zones are fixed for the month, so an unlocked zone keeps its
 * shape until the next monthly recalculation.
 */
export const ZONE_TARGET_SHOPS = 8;
export const ZONE_MIN_KM = WORLD_KM / 16;

export interface Zone {
  id: string;
  x: number;
  y: number;
  size: number;
  shopCount: number;
}

export function buildZones(points: Pt[], target = ZONE_TARGET_SHOPS, minKm = ZONE_MIN_KM): Zone[] {
  const out: Omit<Zone, "id">[] = [];
  const split = (x: number, y: number, size: number, pts: Pt[]) => {
    if (pts.length > target && size / 2 >= minKm) {
      const h = size / 2;
      for (const [dx, dy] of [[0, 0], [h, 0], [0, h], [h, h]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        split(nx, ny, h, pts.filter((p) => inSquare(p, nx, ny, h)));
      }
      return;
    }
    out.push({ x, y, size, shopCount: pts.length });
  };
  split(0, 0, WORLD_KM, points.filter((p) => inSquare(p, 0, 0, WORLD_KM)));
  out.sort((a, b) => a.y - b.y || a.x - b.x);
  return out.map((z, i) => ({ ...z, id: `Z${String(i + 1).padStart(2, "0")}` }));
}

function inSquare(p: Pt, x: number, y: number, size: number): boolean {
  // Half-open squares, except at the outer edge of the map.
  const inX = p.x >= x && (p.x < x + size || (x + size >= WORLD_KM && p.x <= WORLD_KM));
  const inY = p.y >= y && (p.y < y + size || (y + size >= WORLD_KM && p.y <= WORLD_KM));
  return inX && inY;
}

export function zoneOf(zones: Zone[], p: Pt): Zone | undefined {
  return zones.find((z) => inSquare(p, z.x, z.y, z.size));
}
