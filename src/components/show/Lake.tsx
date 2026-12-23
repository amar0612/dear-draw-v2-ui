import { useEffect, useRef } from "react";
import type { StageTone } from "../stage/StageArt";

const SKY: Record<StageTone, { sky: [string, string, string]; hills: [string, string] }> = {
  sun: { sky: ["#140d30", "#5a2646", "#d8703f"], hills: ["#3a1c3c", "#170c20"] },
  dusk: { sky: ["#130e38", "#5a2766", "#e07a72"], hills: ["#3d1f55", "#160b2a"] },
  night: { sky: ["#040716", "#0f1848", "#39418c"], hills: ["#151c4a", "#080b20"] }
};
const HORIZON = 0.74;
const LIMIT = 190;
interface Lamp { x: number; y: number; z: number; sway: number; speed: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; warm: boolean }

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

/**
 * The lake behind the draw moment: a sky that fills with lanterns as `fill`
 * goes from 0 to 1, mirrored in the water. With `finale` every shore lets go
 * at once and gold fireworks open. Decorative: it never carries a number.
 */
export function Lake({ tone, fill, finale, still }: { tone: StageTone; fill: number; finale: boolean; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ fill, finale });
  useEffect(() => { live.current = { fill, finale }; }, [fill, finale]);

  useEffect(() => {
    const canvas = ref.current;
    const out = canvas?.getContext("2d", { alpha: false });
    // The sky is painted once to the side, then copied to the screen and into the water.
    const scene = document.createElement("canvas");
    const c = scene.getContext("2d", { alpha: false });
    if (!canvas || !out || !c) return;
    let ratio = Math.min(1.5, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const size = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      scene.width = canvas.width;
      scene.height = Math.ceil(h * HORIZON * ratio);
    };
    size();
    const palette = SKY[tone];
    const lamp = lampSprite();
    const stars = Array.from({ length: 70 }, (_, i) => ({ x: (i * 0.618) % 1, y: ((i * 0.373) % 1) * 0.5, r: i % 9 === 0 ? 1.5 : 0.8, p: i }));
    const lamps: Lamp[] = [];
    const sparks: Spark[] = [];
    const add = (anywhere: boolean) => {
      const z = 0.16 + Math.random() ** 2 * 0.5;
      lamps.push({ x: Math.random(), y: anywhere ? 0.08 + Math.random() * 0.62 : HORIZON - 0.01, z, sway: Math.random() * 7, speed: (0.00022 + z * 0.0005) * (0.8 + Math.random() * 0.4) });
    };
    const hill = (base: number, height: number, seed: number, colour: string) => {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(0, h * HORIZON);
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const peaks = tone === "dusk" ? Math.abs(Math.sin(t * 9 + seed)) * 0.7 + Math.abs(Math.sin(t * 21 + seed)) * 0.3 : (Math.sin(t * 5 + seed) + 1) * 0.35 + (Math.sin(t * 13 + seed * 2) + 1) * 0.12;
        c.lineTo(t * w, h * (HORIZON - base - height * peaks));
      }
      c.lineTo(w, h * HORIZON);
      c.fill();
    };

    const started = performance.now();
    let last = started;
    let released = 0;
    let nextBurst = 0;
    let frame = 0;
    let slow = 0;
    const draw = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      // On a phone that cannot keep up, fewer pixels look better than a stutter.
      slow = now - last > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.75); slow = 0; size(); }
      last = now;
      const t = (now - started) / 1000;
      const { fill: f, finale: end } = live.current;
      const wanted = end ? LIMIT : 6 + f * 70;
      if (lamps.length < wanted) for (let i = 0; i < (still ? wanted : end ? 3 : 1); i++) add(still);

      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, h * HORIZON);
      palette.sky.forEach((s, i) => g.addColorStop([0, 0.55, 1][i] ?? 1, s));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#fff";
      for (const s of stars) {
        c.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * 0.7 + s.p));
        c.fillRect(s.x * w, s.y * h, s.r * 1.4, s.r * 1.4);
      }
      c.globalAlpha = 1;
      hill(0.03, 0.12, 1.3, palette.hills[0]);
      hill(0, 0.06, 4.1, palette.hills[1]);
      // Village windows along the far shore.
      c.fillStyle = "#ffc766";
      for (let i = 0; i < 26; i++) {
        c.globalAlpha = 0.5 + 0.4 * Math.sin(t + i * 2);
        c.fillRect(((i * 0.381) % 1) * w, h * (HORIZON - 0.008 - (i % 4) * 0.006), 2.4, 2.4);
      }

      for (let i = lamps.length - 1; i >= 0; i--) {
        const l = lamps[i] as Lamp;
        l.y -= l.speed * dt * (end ? 2.6 : 1);
        if (l.y < -0.08) { lamps.splice(i, 1); continue; }
        const s = l.z * 84;
        c.globalAlpha = Math.min(1, (HORIZON - l.y) * 14) * (0.55 + l.z * 0.7);
        c.drawImage(lamp, (l.x + Math.sin(t * 0.5 + l.sway) * 0.018) * w - s / 2, l.y * h - s / 2, s, s);
      }

      if (end && !still) {
        released ||= now;
        if (now > nextBurst && now - released < 9000) {
          const x = w * (nextBurst === 0 ? 0.5 : 0.14 + Math.random() * 0.72);
          const y = h * (nextBurst === 0 ? 0.2 : 0.08 + Math.random() * 0.22);
          const n = nextBurst === 0 ? 110 : 54;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const v = (nextBurst === 0 ? 5.6 : 3.4) * (i % 2 ? 1 : 0.62) * (0.92 + Math.random() * 0.16);
            sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, warm: i % 2 === 0 });
          }
          nextBurst = now + 700 + Math.random() * 500;
        }
        c.lineCap = "round";
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i] as Spark;
          p.life -= 0.0085 * dt;
          if (p.life <= 0) { sparks.splice(i, 1); continue; }
          const drag = 0.968 ** dt;
          p.vx *= drag;
          p.vy = p.vy * drag + 0.03 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          c.globalAlpha = Math.min(1, p.life * 1.5);
          c.strokeStyle = p.warm ? "#ffd27a" : "#fff4d6";
          c.lineWidth = 1.7;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x - p.vx * 5, p.y - p.vy * 5);
          c.stroke();
        }
      }
      c.globalAlpha = 1;

      // The water mirrors the sky in thin strips, each shifted a little for ripples.
      const top = h * HORIZON;
      const strip = 5;
      out.setTransform(ratio, 0, 0, ratio, 0, 0);
      out.fillStyle = palette.hills[1];
      out.fillRect(0, top, w, h - top);
      out.drawImage(scene, 0, 0, w, scene.height / ratio);
      out.globalAlpha = 0.62;
      for (let y = 0; y < h - top; y += strip) {
        const from = top - y * 2.1 - strip * 2.1;
        if (from < 0) break;
        const shift = Math.sin(y * 0.32 + t * 1.8) * (1 + y * 0.035);
        out.drawImage(scene, 0, from * ratio, w * ratio, strip * 2.1 * ratio, shift - 24, top + y, w + 48, strip + 0.5);
      }
      out.globalAlpha = 1;
      const shade = out.createLinearGradient(0, top, 0, h);
      shade.addColorStop(0, "rgb(4 6 20 / 0.1)");
      shade.addColorStop(1, "rgb(4 6 20 / 0.85)");
      out.fillStyle = shade;
      out.fillRect(0, top, w, h - top);
      if (!still) frame = requestAnimationFrame(draw);
    };
    const resized = () => { size(); if (still) draw(performance.now()); };
    window.addEventListener("resize", resized);
    draw(performance.now());
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", resized); };
  }, [tone, still]);

  return <canvas ref={ref} className="lake" aria-hidden="true" />;
}
