import { useEffect, useRef, useState, type ReactNode } from "react";
import { finePointer, reducedMotion, ripple, sparks } from "../lib/fx";
import { flee, type Vec } from "../lib/runaway";

export type CtaState = "idle" | "busy" | "success";

interface Props {
  /** Every field is valid: the button holds still, lights up and turns magnetic. */
  ready: boolean;
  /** 0..1 — how hard it runs while not ready (fewer missing fields → slower). */
  strength: number;
  state: CtaState;
  /** Increments when someone submits too early: the button wiggles and complains. */
  nudge: number;
  children: ReactNode;
}

const TAUNTS = ["Nope!", "Too slow", "Fill the form first", "Almost had me", "Not yet…", "Catch me if you can", "Psst: Tab + Enter works"];
const NUDGES = ["Fill the fields first", "Not so fast", "Missing something?"];

const canPlay = () => finePointer() && !reducedMotion();

/**
 * A submit button that slides away from the mouse until the form is valid, squashing as it
 * goes, trailing afterimages and taunting. Once valid it pulls gently toward the pointer.
 * On touch, with reduced motion, or when focused from the keyboard it stays home, and
 * Enter / Tab always work.
 */
export function RunawayButton({ ready, strength, state, nudge, children }: Props) {
  const dock = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const line = useRef<SVGLineElement>(null);
  const ghosts = useRef<(HTMLSpanElement | null)[]>([]);
  const target = useRef<Vec>({ x: 0, y: 0 });
  const mode = useRef<"flee" | "magnet" | "home">("home");
  const [play, setPlay] = useState(canPlay);
  const [away, setAway] = useState(false);
  const [bubble, setBubble] = useState<{ text: string; id: number } | null>(null);
  const lastTaunt = useRef(0);
  const tauntIx = useRef(0);

  useEffect(() => {
    const qs = [window.matchMedia("(pointer: fine)"), window.matchMedia("(prefers-reduced-motion: reduce)")];
    const update = () => setPlay(canPlay());
    qs.forEach(q => q.addEventListener("change", update));
    return () => qs.forEach(q => q.removeEventListener("change", update));
  }, []);

  mode.current = !play || state !== "idle" ? "home" : ready ? "magnet" : strength > 0 ? "flee" : "home";
  useEffect(() => { if (mode.current === "home") target.current = { x: 0, y: 0 }; });

  const say = (text: string) => { lastTaunt.current = performance.now(); setBubble({ text, id: lastTaunt.current }); };

  // Lights up: sparks and a pop.
  const wasReady = useRef(ready);
  useEffect(() => {
    if (ready && !wasReady.current && state === "idle") {
      const d = dock.current, b = btn.current;
      if (d && b && !reducedMotion()) {
        const dr = d.getBoundingClientRect(), br = b.getBoundingClientRect();
        sparks(d, br.left - dr.left + br.width / 2, br.top - dr.top + br.height / 2, 22);
        b.animate([{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(.96)" }, { transform: "scale(1)" }],
          { duration: 520, easing: "cubic-bezier(.3,1.5,.5,1)" });
      }
    }
    wasReady.current = ready;
  }, [ready, state]);

  // Too early: wiggle and complain (works on touch too).
  useEffect(() => {
    if (!nudge) return;
    say(NUDGES[nudge % NUDGES.length]);
    if (!reducedMotion()) {
      btn.current?.animate([0, -8, 7, -5, 3, 0].map(r => ({ transform: `rotate(${r}deg)` })), { duration: 450, easing: "ease-out" });
    }
  }, [nudge]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      const d = dock.current, b = btn.current;
      if (!d || !b || mode.current === "home") return;
      const r = d.getBoundingClientRect();
      const half = { x: b.offsetWidth / 2, y: b.offsetHeight / 2 };
      const pointer = { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) };
      if (mode.current === "magnet") {
        const near = Math.abs(pointer.x) < r.width / 2 + 30 && Math.abs(pointer.y) < r.height / 2 + 30;
        target.current = near
          ? { x: Math.max(-16, Math.min(16, pointer.x * 0.16)), y: Math.max(-7, Math.min(7, pointer.y * 0.2)) }
          : { x: 0, y: 0 };
        return;
      }
      const prev = target.current;
      const next = flee({
        pointer, offset: prev, half, radius: 72, strength,
        range: { x: Math.max(r.width / 2 - half.x - 8, 0), y: Math.max(r.height / 2 - half.y - 6, 0) },
      });
      target.current = next;
      if (Math.hypot(next.x - prev.x, next.y - prev.y) > 28 && performance.now() - lastTaunt.current > 1300) {
        say(TAUNTS[tauntIx.current++ % TAUNTS.length]);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [strength]);

  // One loop: spring the button toward its target, squash with speed, trail ghosts, draw the tether.
  useEffect(() => {
    let raf = 0;
    const p = { x: 0, y: 0 }, v = { x: 0, y: 0 };
    const hist: Vec[] = Array.from({ length: 14 }, () => ({ x: 0, y: 0 }));
    const tick = () => {
      const t = target.current;
      v.x = (v.x + (t.x - p.x) * 0.16) * 0.7;
      v.y = (v.y + (t.y - p.y) * 0.16) * 0.7;
      p.x += v.x; p.y += v.y;
      hist.unshift({ x: p.x, y: p.y }); hist.pop();
      const speed = Math.hypot(v.x, v.y);
      const sx = 1 + Math.min(Math.abs(v.x) / 45, 0.28), sy = 1 - Math.min(Math.abs(v.x) / 70, 0.16);
      if (mover.current) mover.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      if (btn.current) btn.current.style.scale = `${sx} ${sy}`;
      if (btn.current) btn.current.style.rotate = `${(v.x * 0.5).toFixed(2)}deg`;
      ghosts.current.forEach((g, i) => {
        if (!g) return;
        const h = hist[i === 0 ? 4 : 9];
        g.style.transform = `translate3d(${h.x}px, ${h.y}px, 0)`;
        g.style.opacity = String(Math.min(speed / 10, 1) * (i === 0 ? 0.35 : 0.18));
      });
      const d = dock.current;
      if (line.current && d) {
        const cx = d.clientWidth / 2, cy = d.clientHeight / 2;
        line.current.setAttribute("x1", String(cx)); line.current.setAttribute("y1", String(cy));
        line.current.setAttribute("x2", String(cx + p.x)); line.current.setAttribute("y2", String(cy + p.y));
      }
      const isAway = Math.hypot(p.x, p.y) > 24;
      setAway(prev => (prev === isAway ? prev : isAway));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={`dock${away ? " dock--away" : ""}${ready ? " dock--ready" : ""}`} ref={dock}>
      <svg className="dock-band" aria-hidden><line ref={line} /></svg>
      <span className="dock-socket" aria-hidden />
      <span className="ghost" ref={el => { ghosts.current[0] = el; }} aria-hidden />
      <span className="ghost" ref={el => { ghosts.current[1] = el; }} aria-hidden />
      <div className="mover" ref={mover}>
        {bubble && <span className="bubble" key={bubble.id} aria-hidden onAnimationEnd={() => setBubble(null)}>{bubble.text}</span>}
        <button
          ref={btn}
          type="submit"
          className={`cta cta--${state}${ready ? " cta--ready" : ""}`}
          aria-disabled={!ready || state !== "idle"}
          aria-busy={state === "busy"}
          onFocus={() => { target.current = { x: 0, y: 0 }; }}
          onPointerDown={ripple}
        >
          <span className="cta-label">{children}</span>
          <span className="spinner" aria-hidden />
          <svg className="cta-check" viewBox="0 0 24 24" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} /></svg>
          <span className="sr-only">{state === "busy" ? "Working" : state === "success" ? "Done" : ""}</span>
        </button>
      </div>
    </div>
  );
}
