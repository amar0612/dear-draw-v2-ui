import { bursts, seed, type Painter } from "./painting";

const HORIZON = 0.74;
const LIMIT = 190;
const FAR = "#151c4a";
const NEAR = "#080b20";
interface Lamp { x: number; y: number; z: number; sway: number; speed: number }

function lampSprite(): HTMLCanvasElement {
  const s = document.createElement("canvas");
  s.width = s.height = 96;
  const c = s.getContext("2d");
  if (!c) return s;
  const halo = c.createRadialGradient(48, 50, 4, 48, 50, 47);
  halo.addColorStop(0, "rgb(255 190 90 / 0.75)");
  halo.addColorStop(1, "rgb(255 140 40 / 0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 96, 96);
  const paper = c.createLinearGradient(0, 28, 0, 70);
  paper.addColorStop(0, "#e8752f");
  paper.addColorStop(0.6, "#ffbf5e");
  paper.addColorStop(1, "#fff3c8");
  c.fillStyle = paper;
  c.beginPath();
  c.moveTo(35, 44);
  c.bezierCurveTo(35, 22, 61, 22, 61, 44);
  c.lineTo(56, 69);
  c.lineTo(40, 69);
  c.closePath();
  c.fill();
  return s;
}

/** 8 PM: a lantern night seen from a boat. The sky fills as the draw goes on, mirrored in the water. */
export function lake(): Painter {
  const lamp = lampSprite();
  const fire = bursts(["#ffd27a", "#fff4d6"]);
  // The sky is painted once to the side, then copied to the screen and into the water.
  const scene = document.createElement("canvas");
  const c = scene.getContext("2d", { alpha: false });
  let lamps: Lamp[] = [];
  const add = (anywhere: boolean) => {
    const z = 0.16 + Math.random() ** 2 * 0.5;
    lamps.push({ x: Math.random(), y: anywhere ? 0.08 + Math.random() * 0.62 : HORIZON - 0.01, z, sway: Math.random() * 7, speed: (0.00022 + z * 0.0005) * (0.8 + Math.random() * 0.4) });
  };
  return (f) => {
    if (!c) return;
    const { out, w, h, ratio, t, dt, fill, end, look, still } = f;
    const top = h * HORIZON;
    const sw = Math.round(w * ratio);
    const sh = Math.ceil(top * ratio);
    if (scene.width !== sw || scene.height !== sh) { scene.width = sw; scene.height = sh; }
    const wanted = end !== null ? LIMIT : 6 + fill * 70;
    if (lamps.length > wanted + 30) lamps = lamps.slice(-wanted);
    if (lamps.length < wanted) for (let i = 0; i < (still ? wanted : end !== null ? 3 : 1); i++) add(still);

    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, top);
    g.addColorStop(0, "#040716"); g.addColorStop(0.55, "#0f1848"); g.addColorStop(1, "#4a4a9c");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff";
    for (let i = 0; i < 70; i++) {
      c.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.7 + i));
      c.fillRect(seed(i) * w, seed(i + 80) * h * 0.5, i % 9 ? 1.2 : 2.2, i % 9 ? 1.2 : 2.2);
    }
    c.globalAlpha = 1;
    const mx = w * 0.15 + look * 6;
    const my = h * 0.15;
    const moon = c.createRadialGradient(mx, my, 10, mx, my, 110);
    moon.addColorStop(0, "#fffbe9"); moon.addColorStop(0.2, "#f3ecd0"); moon.addColorStop(0.23, "rgb(200 205 255 / 0.32)"); moon.addColorStop(1, "rgb(160 170 255 / 0)");
    c.fillStyle = moon;
    c.fillRect(mx - 110, my - 110, 220, 220);

    const hill = (base: number, height: number, k: number, depth: number, colour: string) => {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(0, top);
      for (let i = 0; i <= 40; i++) {
        const x = i / 40;
        const u = x - look * depth;
        c.lineTo(x * w, h * (HORIZON - base - height * ((Math.sin(u * 5 + k) + 1) * 0.35 + (Math.sin(u * 13 + k * 2) + 1) * 0.12)));
      }
      c.lineTo(w, top);
      c.fill();
    };
    hill(0.03, 0.12, 1.3, 0.02, FAR);
    hill(0, 0.06, 4.1, 0.05, NEAR);
    c.fillStyle = "#ffc766";
    for (let i = 0; i < 26; i++) {
      c.globalAlpha = 0.5 + 0.4 * Math.sin(t + i * 2);
      c.fillRect(((i * 0.381) % 1) * w + look * w * 0.05, h * (HORIZON - 0.008 - (i % 4) * 0.006), 2.4, 2.4);
    }
    lamps = lamps.filter((l) => (l.y -= l.speed * dt * (end !== null ? 2.6 : 1)) > -0.08);
    for (const l of lamps) {
      const s = l.z * 84;
      c.globalAlpha = Math.max(0, Math.min(1, (HORIZON - l.y) * 14) * (0.55 + l.z * 0.7));
      c.drawImage(lamp, (l.x + Math.sin(t * 0.5 + l.sway) * 0.018 + look * l.z * 0.12) * w - s / 2, l.y * h - s / 2, s, s);
    }
    c.globalAlpha = 1;
    fire({ ...f, out: c });

    // The water mirrors the sky in thin strips, each shifted a little for ripples.
    const strip = 5;
    out.fillStyle = NEAR;
    out.fillRect(0, top, w, h - top);
    out.drawImage(scene, 0, 0, w, sh / ratio);
    out.globalAlpha = 0.62;
    for (let y = 0; y < h - top; y += strip) {
      const from = top - y * 2.1 - strip * 2.1;
      if (from < 0) break;
      const shift = Math.sin(y * 0.32 + t * 1.8) * (1 + y * 0.035);
      out.drawImage(scene, 0, from * ratio, sw, strip * 2.1 * ratio, shift - 24, top + y, w + 48, strip + 0.5);
    }
    out.globalAlpha = 1;
    const shade = out.createLinearGradient(0, top, 0, h);
    shade.addColorStop(0, "rgb(4 6 20 / 0.1)");
    shade.addColorStop(1, "rgb(4 6 20 / 0.85)");
    out.fillStyle = shade;
    out.fillRect(0, top, w, h - top);

    // The bow of the viewer's own boat, rocking, with a lamp on it.
    out.save();
    out.translate(w / 2 - look * 22, h + 6 + Math.sin(t * 0.9) * 4);
    out.rotate(Math.sin(t * 0.7) * 0.022);
    const bow = Math.min(w * 0.46, 250);
    const tip = -h * 0.165;
    out.fillStyle = "#1c0f14";
    out.beginPath(); out.moveTo(-bow, 20); out.quadraticCurveTo(-bow * 0.5, tip * 0.55, 0, tip); out.quadraticCurveTo(bow * 0.5, tip * 0.55, bow, 20); out.fill();
    out.fillStyle = "#3b2119";
    out.beginPath(); out.moveTo(-bow * 0.8, 20); out.quadraticCurveTo(-bow * 0.38, tip * 0.45, 0, tip * 0.84); out.quadraticCurveTo(bow * 0.38, tip * 0.45, bow * 0.8, 20); out.fill();
    out.drawImage(lamp, -34, tip - 50, 68, 68);
    out.restore();
  };
}
