import { useEffect, useRef } from "react";

const R = 100;
const BALL = 13;
interface Ball { x: number; y: number; vx: number; vy: number; hue: string }

/** A glass drum of tumbling balls. They carry stars, never digits: only published numbers are ever drawn. */
export function Machine({ colours, wild }: { colours: readonly string[]; wild: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ colours, wild });
  useEffect(() => { live.current = { colours, wild }; }, [colours, wild]);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const px = Math.min(2, window.devicePixelRatio || 1) * 200;
    canvas.width = canvas.height = px;
    const balls: Ball[] = Array.from({ length: 24 }, (_, i) => ({ x: Math.cos(i * 2.4) * (i * 3), y: Math.sin(i * 2.4) * (i * 3), vx: Math.sin(i * 7) * 3, vy: Math.cos(i * 5) * 3, hue: "" }));
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(2, (now - last) / 16.7);
      last = now;
      const force = live.current.wild ? 1.9 : 1;
      for (const b of balls) {
        // Air jet from below, a slow swirl, and gravity.
        if (b.y > 45 && Math.abs(b.x) < 55) b.vy -= (0.9 + Math.random() * 0.9) * force * dt;
        b.vx += (-b.y * 0.0024 + (Math.random() - 0.5) * 0.35) * force * dt;
        b.vy += 0.26 * dt;
        const v = Math.hypot(b.vx, b.vy);
        const max = 6.5 * force;
        if (v > max) { b.vx *= max / v; b.vy *= max / v; }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i] as Ball;
        const b = balls[j] as Ball;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= BALL * 2) continue;
        const push = (BALL * 2 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const k = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) * 0.9;
        if (k < 0) { a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; }
      }
      c.setTransform(px / 200, 0, 0, px / 200, px / 2, px / 2);
      c.clearRect(-R, -R, 200, 200);
      balls.forEach((b, i) => {
        const d = Math.hypot(b.x, b.y);
        const lim = R - 5 - BALL;
        if (d > lim) {
          const nx = b.x / d;
          const ny = b.y / d;
          b.x = nx * lim; b.y = ny * lim;
          const k = b.vx * nx + b.vy * ny;
          if (k > 0) { b.vx -= 1.75 * k * nx; b.vy -= 1.75 * k * ny; }
        }
        const { colours: cs } = live.current;
        const g = c.createRadialGradient(b.x - 4, b.y - 5, 1, b.x, b.y, BALL);
        g.addColorStop(0, "#fff");
        g.addColorStop(0.35, cs[i % cs.length] ?? "#fff");
        g.addColorStop(1, "rgb(20 12 30)");
        c.fillStyle = g;
        c.beginPath(); c.arc(b.x, b.y, BALL, 0, 7); c.fill();
        c.fillStyle = "rgb(255 255 255 / 0.85)";
        c.font = "11px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
        c.fillText("★", b.x, b.y + 0.5);
      });
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className={`drum${wild ? " is-wild" : ""}`} aria-hidden="true">
      <canvas ref={ref} />
      <span className="drum__glass" />
      <span className="drum__base" />
    </div>
  );
}
