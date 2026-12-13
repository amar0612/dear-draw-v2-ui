import { useEffect, useRef, useState, type ReactNode } from "react";
import { flee, type Vec } from "../lib/runaway";

interface Props {
  /** Every field is valid: the button holds still and lights up. */
  ready: boolean;
  /** 0..1 — how hard it runs while not ready (fewer missing fields → slower). */
  strength: number;
  busy: boolean;
  children: ReactNode;
}

const prefersStill = () =>
  typeof window === "undefined" ||
  !window.matchMedia("(pointer: fine)").matches ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A submit button that slides away from the mouse until the form is valid.
 * Only for a fine pointer with motion allowed: on touch, with reduced motion,
 * or when focused from the keyboard it stays home, and Enter / Tab always work.
 */
export function RunawayButton({ ready, strength, busy, children }: Props) {
  const dock = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const line = useRef<SVGLineElement>(null);
  const target = useRef<Vec>({ x: 0, y: 0 });
  const pos = useRef<Vec>({ x: 0, y: 0 });
  const [still, setStill] = useState(prefersStill);
  const [away, setAway] = useState(false);

  useEffect(() => {
    const queries = [window.matchMedia("(pointer: fine)"), window.matchMedia("(prefers-reduced-motion: reduce)")];
    const update = () => setStill(prefersStill());
    queries.forEach(q => q.addEventListener("change", update));
    return () => queries.forEach(q => q.removeEventListener("change", update));
  }, []);

  const active = !still && !ready && !busy && strength > 0;

  useEffect(() => { if (!active) target.current = { x: 0, y: 0 }; }, [active]);

  // Track the pointer anywhere on the page; react only when it gets close.
  useEffect(() => {
    if (!active) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const d = dock.current, b = btn.current;
      if (!d || !b) return;
      const r = d.getBoundingClientRect();
      const half = { x: b.offsetWidth / 2, y: b.offsetHeight / 2 };
      target.current = flee({
        pointer: { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) },
        offset: target.current,
        range: { x: Math.max(r.width / 2 - half.x - 8, 0), y: Math.max(r.height / 2 - half.y - 6, 0) },
        half,
        radius: 70,
        strength,
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [active, strength]);

  // One animation loop moves the button and its tether together.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = pos.current, t = target.current;
      p.x += (t.x - p.x) * 0.22;
      p.y += (t.y - p.y) * 0.22;
      if (Math.abs(t.x - p.x) < 0.1 && Math.abs(t.y - p.y) < 0.1) { p.x = t.x; p.y = t.y; }
      if (btn.current) btn.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) rotate(${(p.x - t.x) * -0.08}deg)`;
      const d = dock.current;
      if (line.current && d) {
        const cx = d.clientWidth / 2, cy = d.clientHeight / 2;
        line.current.setAttribute("x1", String(cx)); line.current.setAttribute("y1", String(cy));
        line.current.setAttribute("x2", String(cx + p.x)); line.current.setAttribute("y2", String(cy + p.y));
      }
      const isAway = Math.hypot(p.x, p.y) > 6;
      setAway(prev => (prev === isAway ? prev : isAway));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`dock${away ? " dock--away" : ""}${ready ? " dock--ready" : ""}`} ref={dock}>
      <svg className="dock-band" aria-hidden>
        <line ref={line} />
      </svg>
      <span className="dock-socket" aria-hidden />
      <button
        ref={btn}
        type="submit"
        className={`cta${ready ? " cta--ready" : ""}${busy ? " cta--busy" : ""}`}
        aria-disabled={!ready || busy}
        aria-busy={busy}
        onFocus={() => { target.current = { x: 0, y: 0 }; }}
      >
        {busy ? <span className="spinner" aria-label="Working" /> : children}
      </button>
    </div>
  );
}
