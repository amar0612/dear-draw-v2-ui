/**
 * Straightens and cleans a receipt photo before it is read: finds the paper,
 * turns it upright, evens out the light, drops coloured pen marks, and levels
 * the printed lines where the paper was tilted or curled.
 *
 * Works on plain arrays, so it needs no canvas and can be tested.
 */

export interface Gray { w: number; h: number; px: Uint8ClampedArray }

const make = (w: number, h: number): Gray => ({ w, h, px: new Uint8ClampedArray(w * h) });
const at = (a: ArrayLike<number>, i: number) => a[i] as number;

/** The brightest of the three colours: print is dark in all of them, a red or blue pen is not. */
export function toGray(rgba: Uint8ClampedArray, w: number, h: number): Gray {
  const g = make(w, h);
  for (let i = 0, k = 0; i < g.px.length; i++, k += 4) g.px[i] = Math.max(at(rgba, k), at(rgba, k + 1), at(rgba, k + 2));
  return g;
}

/** Resizes by averaging when shrinking and blending when enlarging. */
export function resize(g: Gray, w: number, h: number): Gray {
  const out = make(w, h);
  const sx = g.w / w;
  const sy = g.h / h;
  const n = Math.max(1, Math.min(4, Math.round(Math.max(sx, sy))));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) sum += sample(g, (x + (i + 0.5) / n) * sx - 0.5, (y + (j + 0.5) / n) * sy - 0.5);
      out.px[y * w + x] = sum / (n * n);
    }
  }
  return out;
}

function sample(g: Gray, x: number, y: number, outside = 255): number {
  if (x < -1 || y < -1 || x > g.w || y > g.h) return outside;
  const cx = Math.max(0, Math.min(g.w - 1.001, x));
  const cy = Math.max(0, Math.min(g.h - 1.001, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const i = y0 * g.w + x0;
  const right = x0 + 1 < g.w ? 1 : 0;
  const down = y0 + 1 < g.h ? g.w : 0;
  return (at(g.px, i) * (1 - fx) + at(g.px, i + right) * fx) * (1 - fy) + (at(g.px, i + down) * (1 - fx) + at(g.px, i + down + right) * fx) * fy;
}

function boxBlur(g: Gray, r: number): Gray {
  const pass = (src: Gray, dx: number, dy: number): Gray => {
    const out = make(src.w, src.h);
    const len = dx ? src.w : src.h;
    const lanes = dx ? src.h : src.w;
    const step = dx ? 1 : src.w;
    const lane = dy ? 1 : src.w;
    for (let l = 0; l < lanes; l++) {
      const base = l * lane;
      let sum = 0;
      let n = 0;
      for (let i = 0; i < Math.min(r, len); i++) { sum += at(src.px, base + i * step); n++; }
      for (let i = 0; i < len; i++) {
        if (i + r < len) { sum += at(src.px, base + (i + r) * step); n++; }
        if (i - r - 1 >= 0) { sum -= at(src.px, base + (i - r - 1) * step); n--; }
        out.px[base + i * step] = sum / n;
      }
    }
    return out;
  };
  return pass(pass(g, 1, 0), 0, 1);
}

/** The level that best parts a picture into dark and light (Otsu). */
function split(g: Gray): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of g.px) hist[v] = at(hist, v) + 1;
  let total = 0;
  hist.forEach((n, v) => { total += n * v; });
  let best = 128;
  let most = -1;
  let n = 0;
  let sum = 0;
  for (let v = 0; v < 256; v++) {
    n += at(hist, v);
    sum += v * at(hist, v);
    if (!n || n === g.px.length) continue;
    const a = sum / n;
    const b = (total - sum) / (g.px.length - n);
    const between = n * (g.px.length - n) * (a - b) ** 2;
    if (between > most) { most = between; best = v; }
  }
  return best;
}

export interface Paper { x0: number; y0: number; x1: number; y1: number; /** For each row of the small picture, where the paper starts and ends. */ spans: [number, number][]; scale: number }

/** Paper has straight sides: fills notches a shadow or a finger left in them. */
function hull(spans: [number, number][]): void {
  for (const side of [0, 1] as const) {
    const sign = side ? 1 : -1;
    const pts: [number, number][] = [];
    spans.forEach((r, y) => {
      if (r[1] < 0) return;
      const p: [number, number] = [y, r[side] * sign];
      while (pts.length >= 2) {
        const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]] as [[number, number], [number, number]];
        if ((b[1] - a[1]) * (p[0] - a[0]) <= (p[1] - a[1]) * (b[0] - a[0])) pts.pop();
        else break;
      }
      pts.push(p);
    });
    for (let k = 1; k < pts.length; k++) {
      const [a, b] = [pts[k - 1], pts[k]] as [[number, number], [number, number]];
      for (let y = a[0]; y <= b[0]; y++) (spans[y] as [number, number])[side] = Math.round((a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0])) * sign);
    }
  }
}

/** The biggest bright patch in the photo. Null when the paper fills the picture, or nothing stands out. */
export function findPaper(g: Gray): Paper | null {
  const scale = Math.max(1, Math.max(g.w, g.h) / 360);
  const s = boxBlur(resize(g, Math.round(g.w / scale), Math.round(g.h / scale)), 4);
  // A shadow across the paper is darker than the rest of it, so the line is drawn a little low.
  const limit = split(s) * 0.88;
  const seen = new Uint8Array(s.px.length);
  let best: number[] = [];
  for (let start = 0; start < s.px.length; start++) {
    if (seen[start] || at(s.px, start) <= limit) continue;
    const patch = [start];
    seen[start] = 1;
    for (let k = 0; k < patch.length; k++) {
      const i = at(patch, k);
      const x = i % s.w;
      for (const j of [x > 0 ? i - 1 : -1, x < s.w - 1 ? i + 1 : -1, i - s.w, i + s.w]) {
        if (j >= 0 && j < s.px.length && !seen[j] && at(s.px, j) > limit) { seen[j] = 1; patch.push(j); }
      }
    }
    if (patch.length > best.length) best = patch;
  }
  const spans: [number, number][] = Array.from({ length: s.h }, () => [s.w, -1]);
  let [x0, y0, x1, y1] = [s.w, s.h, 0, 0];
  for (const i of best) {
    const x = i % s.w;
    const y = (i - x) / s.w;
    const row = spans[y] as [number, number];
    row[0] = Math.min(row[0], x);
    row[1] = Math.max(row[1], x);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  hull(spans);
  const share = best.length / s.px.length;
  // Too small to be the receipt: better to read the whole photo than to cut the receipt away.
  if (share < 0.08 || share > 0.92) return null;
  return { x0: x0 * scale, y0: y0 * scale, x1: (x1 + 1) * scale, y1: (y1 + 1) * scale, spans, scale };
}

/** Divides the light out, so shaded paper is as white as the rest and the print keeps its darkness. */
function evenLight(g: Gray): Gray {
  const cell = Math.max(8, Math.round(g.w / 60));
  const sw = Math.ceil(g.w / cell);
  const sh = Math.ceil(g.h / cell);
  const top = make(sw, sh);
  const vals: number[] = [];
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      vals.length = 0;
      for (let j = y * cell; j < Math.min(g.h, (y + 1) * cell); j += 2) for (let i = x * cell; i < Math.min(g.w, (x + 1) * cell); i += 2) vals.push(at(g.px, j * g.w + i));
      vals.sort((a, b) => a - b);
      top.px[y * sw + x] = vals[Math.floor(vals.length * 0.8)] ?? 255;
    }
  }
  const light = boxBlur(top, 1);
  const out = make(g.w, g.h);
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const l = Math.max(24, sample(light, (x + 0.5) / cell - 0.5, (y + 0.5) / cell - 0.5));
      out.px[y * g.w + x] = (at(g.px, y * g.w + x) / l) * 255;
    }
  }
  return out;
}

/** Stretches the print to black and the paper to white. */
function contrast(g: Gray): Gray {
  const hist = new Array<number>(256).fill(0);
  for (const v of g.px) hist[v] = at(hist, v) + 1;
  let n = 0;
  let dark = 0;
  while (dark < 200 && n < g.px.length * 0.02) { n += at(hist, dark); dark++; }
  const white = 235;
  const out = make(g.w, g.h);
  for (let i = 0; i < g.px.length; i++) out.px[i] = ((at(g.px, i) - dark) / Math.max(20, white - dark)) * 255;
  return out;
}

const ink = (v: number) => (v < 200 ? 200 - v : 0);

/** How sharply the rows of print stand apart: highest when the lines are level. */
function rowSharpness(g: Gray, slope: number): number {
  const rows = new Float64Array(g.h + 1);
  for (let x = 0; x < g.w; x += 2) {
    const shift = Math.round((x - g.w / 2) * slope);
    for (let y = 0; y < g.h; y++) {
      const v = at(g.px, y * g.w + x);
      const to = y - shift;
      if (v < 200 && to >= 0 && to < g.h) rows[to] = at(rows, to) + ink(v);
    }
  }
  let sum = 0;
  for (let y = 1; y < g.h; y++) sum += (at(rows, y) - at(rows, y - 1)) ** 2;
  return sum;
}

/** The slope of the printed lines: how far down they run for each step across. */
export function findSlope(g: Gray, most = 0.27): number {
  const s = resize(g, 640, Math.max(1, Math.round((g.h * 640) / g.w)));
  let best = 0;
  let top = -1;
  const look = (from: number, to: number, step: number) => {
    for (let t = from; t <= to + 1e-9; t += step) {
      const v = rowSharpness(s, t);
      if (v > top) { top = v; best = t; }
    }
  };
  look(-most, most, 0.01);
  const near = best;
  look(near - 0.01, near + 0.01, 0.002);
  return best;
}

export function turn(g: Gray, quarter: 1 | 2 | 3): Gray {
  const out = quarter === 2 ? make(g.w, g.h) : make(g.h, g.w);
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const [tx, ty] = quarter === 1 ? [g.h - 1 - y, x] : quarter === 2 ? [g.w - 1 - x, g.h - 1 - y] : [y, g.w - 1 - x];
      out.px[ty * out.w + tx] = at(g.px, y * g.w + x);
    }
  }
  return out;
}

function rotate(g: Gray, slope: number): Gray {
  const a = Math.atan(slope);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const w = Math.round(g.w * c + g.h * Math.abs(s));
  const h = Math.round(g.h * c + g.w * Math.abs(s));
  const out = make(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x - w / 2;
      const dy = y - h / 2;
      out.px[y * w + x] = sample(g, dx * c - dy * s + g.w / 2, dx * s + dy * c + g.h / 2);
    }
  }
  return out;
}

/** Trims blank edges left after turning. */
function trim(g: Gray): Gray {
  const cols = new Float64Array(g.w);
  const rows = new Float64Array(g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (at(g.px, y * g.w + x) < 150) { cols[x] = at(cols, x) + 1; rows[y] = at(rows, y) + 1; }
  const edge = (a: Float64Array, least: number): [number, number] => {
    let i = 0;
    let j = a.length - 1;
    while (i < j && at(a, i) < least) i++;
    while (j > i && at(a, j) < least) j--;
    return [i, j];
  };
  const pad = Math.round(g.w * 0.025);
  const [l, r] = edge(cols, g.h * 0.004);
  const [t, b] = edge(rows, g.w * 0.004);
  const x0 = Math.max(0, l - pad);
  const y0 = Math.max(0, t - pad);
  const out = make(Math.min(g.w, r + pad) - x0, Math.min(g.h, b + pad) - y0);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) out.px[y * out.w + x] = at(g.px, (y + y0) * g.w + x + x0);
  return out;
}

/**
 * Levels lines that still bend. The picture is cut into upright strips; each
 * is moved up or down until its rows of print meet those of its neighbour. The
 * shift may differ from the top of the paper to the bottom.
 */
export function flatten(g: Gray): Gray {
  const strips = 16;
  const bands = 6;
  const sw = g.w / strips;
  const bh = g.h / bands;
  const reach = Math.max(4, Math.round(g.w * 0.007));
  const profile = Array.from({ length: strips }, (_, k) => {
    const p = new Float64Array(g.h);
    for (let y = 0; y < g.h; y++) {
      let n = 0;
      for (let x = Math.floor(k * sw); x < Math.floor((k + 1) * sw); x += 2) n += ink(at(g.px, y * g.w + x));
      p[y] = n;
    }
    return p;
  });
  const shifts = Array.from({ length: strips }, () => new Float64Array(bands));
  const mid = strips / 2;
  for (const dir of [1, -1]) {
    for (let k = dir > 0 ? mid : mid - 1; k >= 0 && k < strips; k += dir) {
      const mine = profile[k] as Float64Array;
      for (let b = 0; b < bands; b++) {
        const from = Math.max(0, Math.floor((b - 0.5) * bh));
        const to = Math.min(g.h, Math.ceil((b + 1.5) * bh));
        // The strips already levelled, each at its own shift, make the pattern to match.
        const base = new Float64Array(to - from);
        let last = 0;
        for (let q = 1; q <= 5; q++) {
          const o = k - dir * q;
          if (o < 0 || o >= strips || (dir < 0 && o < mid && k >= o) || (dir > 0 && o < mid - 2)) continue;
          const off = at(shifts[o] as Float64Array, b);
          if (q === 1) last = off;
          for (let y = from; y < to; y++) base[y - from] = at(base, y - from) + (at(profile[o] as Float64Array, Math.max(0, Math.min(g.h - 1, y + Math.round(off)))) || 0);
        }
        let best = last;
        let top = 0;
        let still = 0;
        for (let d = -reach; d <= reach; d++) {
          let sum = 0;
          for (let y = from; y < to; y++) sum += at(base, y - from) * (at(mine, Math.max(0, Math.min(g.h - 1, y + Math.round(last) + d))) || 0);
          if (d === 0) still = sum;
          if (sum > top) { top = sum; best = Math.round(last) + d; }
        }
        // Move only when it clearly helps; an empty strip keeps its neighbour's shift.
        (shifts[k] as Float64Array)[b] = top > still * 1.02 ? best : last;
      }
    }
  }
  const out = make(g.w, g.h);
  const shiftAt = (x: number, y: number) => {
    const kx = Math.max(0, Math.min(strips - 1.001, x / sw - 0.5));
    const ky = Math.max(0, Math.min(bands - 1.001, y / bh - 0.5));
    const [k, b] = [Math.floor(kx), Math.floor(ky)];
    const [fx, fy] = [kx - k, ky - b];
    const s = (i: number, j: number) => at(shifts[i] as Float64Array, j);
    return (s(k, b) * (1 - fx) + s(k + 1, b) * fx) * (1 - fy) + (s(k, b + 1) * (1 - fx) + s(k + 1, b + 1) * fx) * fy;
  };
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) out.px[y * g.w + x] = sample(g, x, y + shiftAt(x, y));
  return out;
}

/** Wipes dark patches that touch the paper's edge: the table or cloth it lies on. */
function clearEdge(g: Gray, blank: (x: number, y: number) => boolean): void {
  const dark = (i: number) => at(g.px, i) < 215;
  const todo: number[] = [];
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x;
      if (dark(i) && (x === 0 || y === 0 || x === g.w - 1 || y === g.h - 1 || blank(x - 1, y) || blank(x + 1, y) || blank(x, y - 1) || blank(x, y + 1))) { g.px[i] = 255; todo.push(i); }
    }
  }
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    const x = i % g.w;
    for (const j of [x > 0 ? i - 1 : -1, x < g.w - 1 ? i + 1 : -1, i - g.w, i + g.w]) if (j >= 0 && j < g.px.length && dark(j)) { g.px[j] = 255; todo.push(j); }
  }
}

/** Letters and digits are taller than they are wide. When most are not, the receipt was photographed sideways. */
export function isSideways(g: Gray): boolean {
  const long = Math.max(g.w, g.h);
  const seen = new Uint8Array(g.px.length);
  let tall = 0;
  let wide = 0;
  for (let start = 0; start < g.px.length; start++) {
    if (seen[start] || at(g.px, start) >= 150) continue;
    seen[start] = 1;
    const mark = [start];
    let [x0, x1, y0, y1] = [g.w, 0, g.h, 0];
    for (let k = 0; k < mark.length; k++) {
      const i = at(mark, k);
      const x = i % g.w;
      const y = (i - x) / g.w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < g.w - 1 ? i + 1 : -1, i - g.w, i + g.w]) if (j >= 0 && j < g.px.length && !seen[j] && at(g.px, j) < 150) { seen[j] = 1; mark.push(j); }
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    // Leaves out dots and dashes, and lines or joined words.
    if (Math.max(w, h) < long * 0.006 || Math.max(w, h) > long * 0.035 || Math.min(w, h) < Math.max(w, h) * 0.35) continue;
    if (h > w * 1.15) tall++;
    else if (w > h * 1.15) wide++;
  }
  return wide > 20 && wide > tall * 1.5;
}

/** Wide enough that the smallest print on a receipt is about 30 dots high. */
const READ_WIDTH = 1500;

/** The photo made ready for reading. */
export function cleanReceipt(photo: Gray): Gray {
  const paper = findPaper(photo);
  let g = photo;
  let blank: ((x: number, y: number) => boolean) | null = null;
  if (paper) {
    const x0 = Math.floor(paper.x0);
    const y0 = Math.floor(paper.y0);
    g = make(Math.min(photo.w, Math.ceil(paper.x1)) - x0, Math.min(photo.h, Math.ceil(paper.y1)) - y0);
    const inside = Array.from({ length: g.h }, (_, y) => {
      const [from, to] = paper.spans[Math.min(paper.spans.length - 1, Math.floor((y + y0) / paper.scale))] ?? [0, -1];
      return [Math.ceil((from + 2) * paper.scale) - x0, Math.floor((to - 1) * paper.scale) - x0] as const;
    });
    for (let y = 0; y < g.h; y++) {
      const [l, r] = inside[y] as readonly [number, number];
      for (let x = 0; x < g.w; x++) g.px[y * g.w + x] = at(photo.px, (y + y0) * photo.w + Math.max(l, Math.min(r, x)) + x0) || 0;
    }
    blank = (x, y) => { const [l, r] = inside[Math.max(0, Math.min(inside.length - 1, y))] as readonly [number, number]; return x < l || x > r; };
  }
  g = evenLight(g);
  // What lies beside the paper is blanked once the light is even, or its edge would read as print.
  if (blank) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (blank(x, y)) g.px[y * g.w + x] = 255;
  g = contrast(g);
  if (blank) clearEdge(g, blank);
  // Print running up the picture: the receipt was photographed sideways.
  if (isSideways(g)) g = turn(g, 1);
  g = trim(rotate(g, findSlope(g)));
  g = resize(g, READ_WIDTH, Math.max(1, Math.round((g.h * READ_WIDTH) / g.w)));
  return contrast(flatten(g));
}
