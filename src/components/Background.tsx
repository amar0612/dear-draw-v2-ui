import { useEffect, useRef } from "react";
import { reducedMotion } from "../lib/fx";

interface Ribbon { y: number; amp: number; freq: number; speed: number; width: number; rgb: string; alpha: number }

const RIBBONS: Ribbon[] = [
  { y: 0.2, amp: 60, freq: 1.3, speed: 0.00022, width: 1, rgb: "56,189,248", alpha: 0.95 },
  { y: 0.32, amp: 38, freq: 2.1, speed: 0.0003, width: 0.5, rgb: "165,243,252", alpha: 0.75 },
  { y: 0.48, amp: 95, freq: 0.9, speed: 0.00016, width: 1.8, rgb: "14,165,233", alpha: 0.5 },
  { y: 0.66, amp: 50, freq: 1.7, speed: 0.00026, width: 0.6, rgb: "251,191,36", alpha: 0.6 },
  { y: 0.82, amp: 70, freq: 1.1, speed: 0.00018, width: 1.3, rgb: "56,189,248", alpha: 0.4 },
];
const LAYERS: [number, number][] = [[46, 0.035], [18, 0.09], [5, 0.3], [1.3, 0.95]];

/** Flowing light ribbons, drifting particles and a glow that follows the pointer. */
export function Background() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let w = 0, h = 0, dpr = 1, raf = 0;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      c.width = w * dpr; c.height = h * dpr;
    };
    resize();
    const mouse = { x: 0.5, y: 0.35, tx: 0.5, ty: 0.35 };
    const onMove = (e: PointerEvent) => { mouse.tx = e.clientX / w; mouse.ty = e.clientY / h; };
    const dots = Array.from({ length: 56 }, () => ({
      x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2,
      s: 0.000012 + Math.random() * 0.00004, p: Math.random() * 6.28, gold: Math.random() < 0.2,
    }));
    const still = reducedMotion();

    const draw = (t: number) => {
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);

      const mx = mouse.x * w, my = mouse.y * h;
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, Math.max(w, h) * 0.5);
      g.addColorStop(0, "rgba(14,165,233,0.17)"); g.addColorStop(1, "rgba(14,165,233,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(w / 2, h / 2); ctx.rotate(-0.4);
      ctx.translate(-w / 2 + (mouse.x - 0.5) * -40, -h / 2 + (mouse.y - 0.5) * -40);
      const x0 = -w * 0.5, x1 = w * 1.5, H = Math.max(h, w * 0.7);
      RIBBONS.forEach((r, i) => {
        for (const [lw, la] of LAYERS) {
          const grad = ctx.createLinearGradient(x0, 0, x1, 0);
          grad.addColorStop(0, `rgba(${r.rgb},0)`);
          grad.addColorStop(0.35 + 0.1 * Math.sin(t * 0.0002 + i), `rgba(${r.rgb},${r.alpha * la})`);
          grad.addColorStop(0.75, `rgba(${r.rgb},${r.alpha * la * 0.4})`);
          grad.addColorStop(1, `rgba(${r.rgb},0)`);
          ctx.strokeStyle = grad; ctx.lineWidth = lw * r.width;
          ctx.beginPath();
          for (let x = x0; x <= x1; x += 22) {
            const y = r.y * H - H * 0.1
              + Math.sin((x / w) * r.freq * Math.PI * 2 + t * r.speed * 6) * r.amp
              + Math.sin(x * 0.0035 + t * 0.0004 + i * 2) * r.amp * 0.45;
            if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });
      ctx.restore();

      for (const d of dots) {
        const y = ((d.y - t * d.s) % 1 + 1) % 1;
        const a = 0.15 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.002 + d.p));
        ctx.fillStyle = d.gold ? `rgba(251,191,36,${a})` : `rgba(186,230,253,${a})`;
        ctx.beginPath();
        ctx.arc(d.x * w + (mouse.x - 0.5) * d.r * 12, y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => { resize(); if (still) requestAnimationFrame(draw); };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas className="bg-canvas" ref={ref} aria-hidden />;
}
