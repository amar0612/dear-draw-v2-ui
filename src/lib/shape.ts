// The card's outline: a rectangle with four cut corners [top-left, top-right, bottom-right, bottom-left].
export type Cuts = [number, number, number, number];

export function chamfer(w: number, h: number, [tl, tr, br, bl]: Cuts): [number, number][] {
  return [[tl, 0], [w - tr, 0], [w, tr], [w, h - br], [w - br, h], [bl, h], [0, h - bl], [0, tl]];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Rest shape (two cut corners) blended into an octagon by m ∈ [0, 1]. */
export function morphCuts(w: number, h: number, m: number, rest = 30): Cuts {
  const oct = Math.min(w, h) * 0.22;
  return [lerp(rest, oct, m), lerp(0, oct, m), lerp(rest, oct, m), lerp(0, oct, m)];
}
