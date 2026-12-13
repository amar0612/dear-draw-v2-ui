// Where the runaway button goes. Pure geometry so it can be tested without a DOM.
// Coordinates are relative to the centre of the dock (the track the button lives in).

export interface Vec { x: number; y: number }

export interface FleeInput {
  /** Pointer position relative to the dock centre. */
  pointer: Vec;
  /** Current button offset from its home (the dock centre). */
  offset: Vec;
  /** Half the free travel inside the dock on each axis. */
  range: Vec;
  /** Half the button size. */
  half: Vec;
  /** How close (px, from the button's EDGE) the pointer may come before it flees. */
  radius: number;
  /** 0 = stands still, 1 = full speed. */
  strength: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Distance from a point to the edge of an axis-aligned box (0 if inside). */
export function edgeDistance(p: Vec, centre: Vec, half: Vec): number {
  const dx = Math.max(Math.abs(p.x - centre.x) - half.x, 0);
  const dy = Math.max(Math.abs(p.y - centre.y) - half.y, 0);
  return Math.hypot(dx, dy);
}

export function flee({ pointer, offset, range, half, radius, strength }: FleeInput): Vec {
  if (strength <= 0) return { x: 0, y: 0 };
  const d = edgeDistance(pointer, offset, half);
  if (d >= radius) return offset;

  let dx = offset.x - pointer.x;
  let dy = offset.y - pointer.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  // Mostly sideways: the dock is wide and short, so prefer the long axis.
  if (Math.abs(dx) < 0.35) dx = (offset.x <= 0 ? 1 : -1) * 0.6;

  const push = (radius - d + 24) * strength;
  const next = {
    x: clamp(offset.x + dx * push * 1.6, -range.x, range.x),
    y: clamp(offset.y + dy * push * 0.5, -range.y, range.y),
  };

  // Cornered against a wall and the pointer is still on top of it: slip past to the other side.
  const pinned = Math.abs(next.x) >= range.x - 0.5;
  if (pinned && edgeDistance(pointer, next, half) < radius * 0.6) {
    next.x = -Math.sign(next.x || 1) * range.x * 0.8;
  }
  return next;
}
