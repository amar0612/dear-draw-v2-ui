import { useEffect, useRef } from "react";

const COLOURS = ["#ffd45e", "#ff7a59", "#6fe3ff", "#ff8fc7", "#a99bff", "#fff3c9", "#6ff0b0"];
interface Bit { x: number; y: number; vx: number; vy: number; life: number; fade: number; colour: string; paper: number; spin: number }

/** Fireworks and falling paper for the headline moment. It settles by itself after about nine seconds. */
export function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    c.scale(ratio, ratio);
    const bits: Bit[] = [];
    const pick = () => COLOURS[Math.floor(Math.random() * COLOURS.length)] ?? "#fff";
    const burst = (x: number, y: number, n: number, power: number) => {
      const a = pick();
      const b = pick();
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const v = power * (i % 3 === 0 ? 0.55 : 0.85 + Math.random() * 0.3);
        bits.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, life: 1, fade: 0.012 + Math.random() * 0.008, colour: i % 3 === 0 ? b : a, paper: 0, spin: 0 });
      }
    };
    const paper = (n: number, y: () => number) => {
      for (let i = 0; i < n; i++) bits.push({ x: Math.random() * w, y: y(), vx: (Math.random() - 0.5) * 2, vy: 1.4 + Math.random() * 2, life: 1, fade: 0.0028, colour: pick(), paper: 5 + Math.random() * 6, spin: Math.random() * 6 });
    };
    burst(w / 2, h * 0.4, 90, 9);
    paper(70, () => -Math.random() * h * 0.6);
    const start = performance.now();
    let next = start + 350;
    let last = start;
    let frame = 0;
    const step = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.7);
      last = now;
      if (now > next && now - start < 6500) {
        burst(w * (0.12 + Math.random() * 0.76), h * (0.1 + Math.random() * 0.34), 46, 4 + Math.random() * 3);
        paper(6, () => -10);
        next = now + 420 + Math.random() * 380;
      }
      c.clearRect(0, 0, w, h);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i] as Bit;
        b.life -= b.fade * dt;
        if (b.life <= 0 || b.y > h + 20) { bits.splice(i, 1); continue; }
        if (b.paper) { b.spin += 0.12 * dt; b.vx += Math.sin(b.spin) * 0.05 * dt; }
        else { const drag = 0.965 ** dt; b.vx *= drag; b.vy = b.vy * drag + 0.055 * dt; }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        c.globalAlpha = Math.min(1, b.life * 1.6);
        c.fillStyle = b.colour;
        if (b.paper) {
          const s = Math.abs(Math.cos(b.spin));
          c.fillRect(b.x - b.paper / 2, b.y - (b.paper * s) / 2, b.paper, Math.max(1, b.paper * 1.4 * s));
        } else {
          c.strokeStyle = b.colour;
          c.lineWidth = 2.2;
          c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 2.4, b.y - b.vy * 2.4); c.stroke();
        }
      }
      c.globalAlpha = 1;
      if (bits.length || now - start < 6500) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} className="show__sky" aria-hidden="true" />;
}
