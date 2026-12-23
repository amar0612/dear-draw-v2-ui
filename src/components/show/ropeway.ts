import { bursts, mix, seed, sky, type Painter } from "./painting";

/** 6 PM: a cable-car ride through Sikkim's peaks, from sunset into the first stars. */
export function ropeway(): Painter {
  const snowBursts = bursts(["#ffffff", "#ffc2d6"], true);
  return (f) => {
    const { out: c, w, h, t, fill, end, look, still } = f;
    const glow = end === null ? 0 : still ? 1 : Math.min(1, end / 1.8);
    const k = fill * 0.85;
    const ride = still ? 90 : t * 26;
    sky(c, w, h * 0.8, [mix([45, 28, 98], [7, 9, 42], k), mix([168, 62, 116], [48, 36, 104], k), mix([255, 160, 98], [206, 96, 122], k), "#ffd0a0"]);
    c.fillStyle = "#fff";
    for (let i = 0; i < 70; i++) {
      c.globalAlpha = fill * (0.3 + 0.6 * Math.abs(Math.sin(t * 0.8 + i)));
      c.fillRect(seed(i) * w, seed(i + 90) * h * 0.42, i % 8 ? 1.4 : 2.4, i % 8 ? 1.4 : 2.4);
    }
    c.globalAlpha = 1;
    const sy = h * (0.42 + fill * 0.2);
    const sun = c.createRadialGradient(w * 0.32, sy, 10, w * 0.32, sy, 190);
    sun.addColorStop(0, "#fff2c4"); sun.addColorStop(0.17, "#ffd27e"); sun.addColorStop(0.2, "rgb(255 190 110 / 0.5)"); sun.addColorStop(1, "rgb(255 150 100 / 0)");
    c.fillStyle = sun;
    c.fillRect(0, sy - 190, w, 380);

    /** Peaks at even points, passes at odd ones; each has a lit side, a shaded side and a snow cap. */
    const range = (depth: number, base: number, tall: number, step: number, salt: number, lit: string, shade: string, snow: string, dim: string) => {
      const x0 = ride * depth + look * depth * 44;
      const first = Math.floor(x0 / step) - 2;
      const at = (i: number): [number, number] => [i * step - x0 + (seed(i + salt) - 0.5) * step * 0.5, h * (base - tall * (i % 2 ? 0.12 + seed(i + salt) * 0.16 : 0.55 + seed(i + salt) * 0.45))];
      for (let i = first - (first % 2); i * step - x0 < w + step * 2; i += 2) {
        const [px, py] = at(i);
        const [lx, ly] = at(i - 1);
        const [rx, ry] = at(i + 1);
        const foot = h * base;
        const deep = foot + h * 0.2;
        c.fillStyle = lit;
        c.beginPath(); c.moveTo(px, py); c.lineTo(lx, ly); c.lineTo(lx, deep); c.lineTo(px + step * 0.12, deep); c.fill();
        c.fillStyle = shade;
        c.beginPath(); c.moveTo(px, py); c.lineTo(rx, ry); c.lineTo(rx + 1, deep); c.lineTo(px + step * 0.12, deep); c.fill();
        const cut = 0.48;
        const lo = (n: number) => py + (foot - py) * n;
        c.fillStyle = snow;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + (lx - px) * cut, py + (ly - py) * cut); c.lineTo(px - step * 0.16, lo(0.24)); c.lineTo(px - step * 0.06, lo(0.4)); c.lineTo(px + step * 0.03, lo(0.26)); c.fill();
        c.fillStyle = dim;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + (rx - px) * cut, py + (ry - py) * cut); c.lineTo(px + step * 0.15, lo(0.2)); c.lineTo(px + step * 0.1, lo(0.34)); c.lineTo(px + step * 0.03, lo(0.26)); c.fill();
      }
    };
    const mist = (y: number, a: number) => {
      const g = c.createLinearGradient(0, h * (y - 0.13), 0, h * y);
      g.addColorStop(0, "rgb(255 190 175 / 0)"); g.addColorStop(1, `rgb(255 190 175 / ${a})`);
      c.fillStyle = g;
      c.fillRect(0, h * (y - 0.13), w, h * 0.13);
    };
    range(0.18, 0.72, 0.34, 92, 5, mix([150, 88, 142], [82, 66, 140], k), mix([104, 60, 124], [54, 45, 112], k), mix([255, 214, 196], [255, 205, 92], glow), mix([214, 150, 176], [240, 160, 80], glow));
    mist(0.72, 0.5);
    range(0.5, 0.82, 0.24, 118, 31, mix([98, 52, 112], [52, 42, 104], k), mix([66, 36, 92], [33, 28, 78], k), mix([244, 196, 200], [255, 214, 120], glow), mix([170, 116, 160], [220, 146, 84], glow));
    mist(0.82, 0.32);

    // Pine ridge with a hill town whose windows come on as it gets dark.
    const x1 = ride * 1.5 + look * 60;
    const slope = (x: number) => h * (0.83 + 0.025 * Math.sin(x / 130) + 0.014 * Math.sin(x / 47));
    c.fillStyle = "#1b1140";
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, slope(x + x1));
    c.lineTo(w, h);
    c.fill();
    for (let i = Math.floor(x1 / 15) - 1; i * 15 - x1 < w + 20; i++) {
      const x = i * 15 - x1;
      const y = slope(i * 15) + 4;
      if (Math.floor(i / 9) % 3 === 0) {
        const s = 11 + seed(i) * 11;
        c.fillStyle = "#2a1a55";
        c.fillRect(x, y - s, 13, s + 6);
        c.fillStyle = "#ffcf7a";
        if (seed(i + 7) < 0.25 + fill) { c.fillRect(x + 3, y - s + 4, 2.6, 3.4); c.fillRect(x + 8, y - s + 4, 2.6, 3.4); }
      } else {
        const s = 17 + seed(i) * 20;
        c.fillStyle = "#160d36";
        c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + 8, y + 3); c.lineTo(x - 8, y + 3); c.fill();
      }
    }

    // Snow in the air, thicker at the end.
    c.fillStyle = "#fff";
    const flakes = 26 + Math.round(glow * 90);
    for (let i = 0; i < flakes; i++) {
      const z = 0.4 + seed(i + 500) * 0.9;
      const x = (((seed(i + 600) * w - ride * z * 1.3 + Math.sin(t + i) * 12) % w) + w) % w;
      const y = ((seed(i + 700) + (still ? 0 : t * 0.045 * z)) % 1) * h;
      c.globalAlpha = 0.35 + z * 0.4;
      c.beginPath(); c.arc(x, y, z * 1.7, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    snowBursts(f);
  };
}
