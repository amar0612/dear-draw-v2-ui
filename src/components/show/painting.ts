/** What a scene is told each frame. Scenes are decoration: they never receive a number to draw. */
export interface Frame {
  out: CanvasRenderingContext2D;
  w: number; h: number; ratio: number;
  /** Seconds since the show opened, and this frame's length in 60ths. */
  t: number; dt: number;
  /** How far the draw has got, 0 to 1, already eased. */
  fill: number;
  /** Seconds since the headline finished, or null before that. */
  end: number | null;
  /** Where the viewer is looking, -1 to 1, from the pointer or a tilted phone. */
  look: number;
  still: boolean;
}
export type Painter = (f: Frame) => void;

export const TAU = Math.PI * 2;
/** A repeatable value from 0 to 1 for a whole number, so scenery never jumps. */
export const seed = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

type Rgb = [number, number, number];
export const mix = (a: Rgb, b: Rgb, k: number) => `rgb(${a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * k)).join(" ")})`;

export function sky(c: CanvasRenderingContext2D, w: number, h: number, stops: string[]) {
  const g = c.createLinearGradient(0, 0, 0, h);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

/** Expanding rings of light for a finale. `flake` gives six-armed snow bursts instead of rounds. */
export function bursts(colours: [string, string], flake = false) {
  let list: Array<{ x: number; y: number; vx: number; vy: number; life: number; first: boolean }> = [];
  let next = 0;
  return ({ out: c, w, h, end, dt, still }: Frame) => {
    if (end === null) { list = []; next = 0; return; }
    if (still) return;
    if (end >= next && end < 9) {
      const big = next === 0;
      const x = w * (big ? 0.5 : 0.14 + Math.random() * 0.72);
      const y = h * (big ? 0.2 : 0.08 + Math.random() * 0.22);
      const n = big ? 110 : 54;
      for (let i = 0; i < n; i++) {
        const a = flake ? (Math.floor((i / n) * 6) / 6) * TAU + (Math.random() - 0.5) * 0.12 : (i / n) * TAU;
        const v = (big ? 5.6 : 3.4) * (flake ? 0.15 + Math.random() * 0.85 : (i % 2 ? 1 : 0.62) * (0.92 + Math.random() * 0.16));
        list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, first: i % 2 === 0 });
      }
      next = end + 0.7 + Math.random() * 0.5;
    }
    c.lineCap = "round";
    c.lineWidth = 1.7;
    list = list.filter((p) => (p.life -= 0.0085 * dt) > 0);
    for (const p of list) {
      const drag = 0.968 ** dt;
      p.vx *= drag;
      p.vy = p.vy * drag + 0.03 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, p.life * 1.5);
      c.strokeStyle = colours[p.first ? 0 : 1];
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - p.vx * 5, p.y - p.vy * 5);
      c.stroke();
    }
    c.globalAlpha = 1;
  };
}
