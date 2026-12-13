// Small imperative effects: ripples, sparks and confetti. All skip themselves under reduced motion.
import type { PointerEvent as RPointerEvent } from "react";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = () => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;

/** Material-style ripple from the press point. The element needs position:relative; overflow:hidden. */
export function ripple(e: RPointerEvent<HTMLElement>) {
  if (reducedMotion()) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height) * 2.4;
  const s = document.createElement("span");
  s.className = "ripple";
  s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
  el.appendChild(s);
  s.animate([{ transform: "scale(0)", opacity: 0.5 }, { transform: "scale(1)", opacity: 0 }],
    { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" }).onfinish = () => s.remove();
}

/** A burst of sparks from (x, y) inside host. */
export function sparks(host: HTMLElement, x: number, y: number, count = 18) {
  if (reducedMotion()) return;
  const colors = ["#38bdf8", "#7dd3fc", "#fbbf24", "#e0f2fe"];
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "spark";
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const d = 36 + Math.random() * 60;
    const size = 3 + Math.random() * 4;
    s.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${colors[i % colors.length]}`;
    host.appendChild(s);
    s.animate([
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(0)`, opacity: 0 },
    ], { duration: 600 + Math.random() * 400, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => s.remove();
  }
}

interface Bit { x: number; y: number; vx: number; vy: number; rot: number; vr: number; ball: boolean; r: number; w: number; h: number; color: string; n: number }

/** Lottery-ball confetti bursting from a screen point. */
export function confetti(x: number, y: number) {
  if (reducedMotion()) return;
  const c = document.createElement("canvas");
  c.className = "confetti";
  document.body.appendChild(c);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth, H = window.innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  const ctx = c.getContext("2d");
  if (!ctx) { c.remove(); return; }
  const colors = ["#38bdf8", "#fbbf24", "#f472b6", "#a3e635", "#e6edf7", "#0ea5e9", "#fb923c"];
  const bits: Bit[] = Array.from({ length: 110 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const v = 7 + Math.random() * 11;
    const ball = i % 3 === 0;
    return {
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      ball, r: 7 + Math.random() * 5, w: 6 + Math.random() * 6, h: 3 + Math.random() * 3,
      color: colors[i % colors.length], n: Math.floor(Math.random() * 10),
    };
  });
  const start = performance.now();
  const frame = (now: number) => {
    const t = now - start;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const fade = t > 1800 ? Math.max(0, 1 - (t - 1800) / 900) : 1;
    for (const b of bits) {
      b.vy += 0.3; b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      if (b.ball) {
        const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.35, 1, 0, 0, b.r);
        g.addColorStop(0, "#fff"); g.addColorStop(0.35, b.color); g.addColorStop(1, "rgba(0,0,0,.55)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0b1220"; ctx.font = `700 ${b.r * 0.75}px Inter, system-ui, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(b.n), 0, 0.5);
      } else {
        ctx.fillStyle = b.color; ctx.scale(1, Math.cos(t / 120 + b.rot)); ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      }
      ctx.restore();
    }
    if (t < 2700) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}
