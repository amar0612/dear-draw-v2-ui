import { seed, sky, TAU, type Painter } from "./painting";

const PAPER = ["#ffd24a", "#ff7d5c", "#fff6e6", "#59d3b4", "#ff9cc0"];

function cloudSprite(): HTMLCanvasElement {
  const s = document.createElement("canvas");
  s.width = 320; s.height = 150;
  const c = s.getContext("2d");
  if (!c) return s;
  for (const [x, y, r] of [[80, 92, 50], [130, 66, 60], [190, 74, 56], [242, 96, 46], [160, 100, 54]] as const) {
    const g = c.createRadialGradient(x, y - r * 0.2, r * 0.15, x, y, r);
    g.addColorStop(0, "rgb(255 255 255 / 0.95)");
    g.addColorStop(0.6, "rgb(244 250 255 / 0.7)");
    g.addColorStop(1, "rgb(230 243 255 / 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 320, 150);
  }
  return s;
}

/** 1 PM: a kite day over a Nagaland village. The view climbs as the draw goes on, until it is above the clouds. */
export function kites(): Painter {
  const cloud = cloudSprite();
  return ({ out: c, w, h, t, fill, end, look, still }) => {
    const party = end === null ? 0 : still ? 1 : Math.min(1, end / 1.5);
    const climb = fill * h * 0.42;
    sky(c, w, h, ["#0a4797", "#1f7fcb", "#6dbde9", "#d5eef5"]);

    // Sun, with rays that turn slowly and widen for the finale.
    const sx = w * 0.8 + look * 8;
    const sy = h * 0.15;
    c.save();
    c.translate(sx, sy);
    c.rotate(t * 0.05);
    c.fillStyle = "#fff3b8";
    c.globalAlpha = 0.09 + party * 0.12;
    for (let i = 0; i < 14; i++) {
      c.rotate(TAU / 14);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(h * 1.2, -h * 0.09);
      c.lineTo(h * 1.2, h * 0.09);
      c.fill();
    }
    c.restore();
    const glow = c.createRadialGradient(sx, sy, 8, sx, sy, 150);
    glow.addColorStop(0, "#fffdf0"); glow.addColorStop(0.17, "#fff0a8"); glow.addColorStop(0.24, "rgb(255 225 130 / 0.5)"); glow.addColorStop(1, "rgb(255 225 130 / 0)");
    c.fillStyle = glow;
    c.fillRect(sx - 150, sy - 150, 300, 300);

    const drift = (i: number, depth: number, y: number, size: number, alpha: number) => {
      const span = w + size * 2;
      const x = ((seed(i) * span + t * (4 + depth * 16)) % span) - size + look * depth * 34;
      c.globalAlpha = alpha;
      c.drawImage(cloud, x, y + climb * depth, size, size * 0.47);
      c.globalAlpha = 1;
    };
    for (let i = 0; i < 5; i++) drift(i, 0.25, h * (0.05 + i * 0.1), 130 + seed(i + 9) * 80, 0.55);

    // Hills and village fall away below as the view climbs.
    const ridge = (depth: number, base: number, height: number, k: number, colour: string) => {
      const y0 = h * base + climb * depth;
      const at = (x: number) => y0 - h * height * (0.5 + 0.35 * Math.sin((x / w) * 4.2 + k) + 0.15 * Math.sin((x / w) * 11 + k * 2));
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(-40, h);
      for (let x = -40; x <= w + 40; x += 16) c.lineTo(x + look * depth * 26, at(x));
      c.lineTo(w + 40, h);
      c.fill();
      return at;
    };
    ridge(0.35, 0.74, 0.12, 0.6, "#6fa9b8");
    ridge(0.6, 0.8, 0.11, 2.4, "#3f8a72");
    const near = ridge(1, 0.88, 0.1, 4.4, "#1f6547");
    const house = (px: number, s: number) => {
      const x = px * w + look * 26;
      const y = near(px * w) + 6;
      c.fillStyle = "#5b3420"; c.fillRect(x - s * 0.55, y - s * 0.5, s * 1.1, s * 0.6);
      c.fillStyle = "#c98f48"; c.beginPath(); c.moveTo(x - s, y - s * 0.4); c.lineTo(x, y - s * 1.7); c.lineTo(x + s, y - s * 0.4); c.fill();
      c.strokeStyle = "#3a1d10"; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(x + 3, y - s * 1.55); c.lineTo(x - 8, y - s * 2.1); c.moveTo(x - 3, y - s * 1.55); c.lineTo(x + 8, y - s * 2.1); c.stroke();
    };
    house(0.12, 17); house(0.27, 23); house(0.72, 20); house(0.9, 25);

    // A sea of cloud slides in underneath.
    for (let i = 10; i < 22; i++) {
      const size = 230 + seed(i) * 130;
      const span = w + size;
      const x = ((seed(i + 40) * span + t * 9) % span) - size * 0.75 + look * 40;
      c.globalAlpha = Math.min(1, fill * 1.4);
      c.drawImage(cloud, x, h * (1.2 - fill * 0.5) + (i % 3) * 32, size, size * 0.47);
    }
    c.globalAlpha = 1;

    // Other people's kites, far off. Everyone lets go at the end.
    const n = Math.round(5 + fill * 12 + party * 46);
    for (let i = 0; i < n; i++) {
      const z = 0.35 + seed(i + 70) * 0.65;
      const s = 7 + z * 11;
      const x = seed(i + 100) * w + Math.sin(t * 0.6 + i) * 16 * z + look * z * 44;
      const y = i >= 17 && end !== null && !still ? h * 1.05 - ((end * (0.09 + z * 0.13) + seed(i)) % 1.15) * h : h * (0.24 + seed(i + 200) * 0.48) + Math.cos(t * 0.8 + i * 2) * 9;
      c.save();
      c.translate(x, y);
      c.rotate(Math.sin(t * 0.9 + i) * 0.3);
      c.strokeStyle = "rgb(255 255 255 / 0.6)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, s * 1.2); c.quadraticCurveTo(Math.sin(t * 3 + i) * 9, s * 2, Math.sin(t * 3 + i + 1) * 6, s * 3); c.stroke();
      c.fillStyle = PAPER[i % PAPER.length] ?? "#fff";
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.8, -s * 0.1); c.lineTo(0, s * 1.2); c.lineTo(-s * 0.8, -s * 0.1); c.fill();
      c.restore();
    }

    // Marigold petals for the finale.
    if (party) for (let i = 0; i < 90; i++) {
      const fall = (seed(i + 300) + (still ? 0 : (end ?? 0) * (0.09 + seed(i) * 0.09))) % 1.1;
      c.save();
      c.translate(((seed(i + 400) + Math.sin(t + i) * 0.03 + 1) % 1) * w, fall * h * 1.05 - 20);
      c.rotate(t * 1.6 + i);
      c.globalAlpha = party;
      c.fillStyle = i % 3 ? "#ff9d1c" : "#ffd23d";
      c.beginPath(); c.ellipse(0, 0, 6.5, 2 + 2 * Math.abs(Math.sin(t * 2 + i)), 0, 0, TAU); c.fill();
      c.restore();
    }
  };
}
