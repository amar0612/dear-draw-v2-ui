import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { finePointer, reducedMotion } from "../lib/fx";
import { chamfer, morphCuts } from "../lib/shape";

interface Props {
  /** Fold the card into an octagon (mode switches). */
  morphing: boolean;
  /** Shown in the centre while morphing. */
  overlay?: ReactNode;
  className?: string;
  children: ReactNode;
}

/**
 * The glass card: cut corners, 3D tilt toward the pointer, a light reflection and a border
 * highlight that follow it, a border that draws itself in, and an octagon fold while morphing.
 */
export function GlassCard({ morphing, overlay, className = "", children }: Props) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const scene = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const glow = useRef<SVGRadialGradientElement>(null);
  const polys = useRef<(SVGPolygonElement | null)[]>([]);
  const ticks = useRef<(SVGPolylineElement | null)[]>([]);
  const morphTarget = useRef(morphing ? 1 : 0);
  const [height, setHeight] = useState<number>();
  morphTarget.current = morphing ? 1 : 0;

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    setHeight(el.offsetHeight);
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const st = { m: 1, rx: 0, ry: 0, trx: 0, try: 0, mx: -999, my: -999 };
    const still = reducedMotion();
    if (still) st.m = morphTarget.current;
    const onMove = (e: PointerEvent) => {
      const s = scene.current;
      if (!s || still || !finePointer()) return;
      const r = s.getBoundingClientRect();
      st.mx = e.clientX - r.left; st.my = e.clientY - r.top;
      const nx = st.mx / r.width - 0.5, ny = st.my / r.height - 0.5;
      const near = Math.abs(nx) < 1 && Math.abs(ny) < 0.9;
      st.try = near ? nx * 9 : 0; st.trx = near ? -ny * 7 : 0;
    };
    const onLeave = () => { st.trx = 0; st.try = 0; st.mx = -999; st.my = -999; };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    let raf = 0;
    const tick = () => {
      const s = scene.current, c = card.current, sv = svg.current;
      if (s && c && sv) {
        const k = still ? 1 : 0.11;
        st.m += (morphTarget.current - st.m) * k;
        st.rx += (st.trx - st.rx) * 0.08; st.ry += (st.try - st.ry) * 0.08;
        const w = s.clientWidth, h = s.clientHeight;
        const pts = chamfer(w, h, morphCuts(w, h, st.m));
        c.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
        const str = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
        sv.setAttribute("viewBox", `0 0 ${w} ${h}`);
        polys.current.forEach(p => p?.setAttribute("points", str));
        const a = pts[7], b = pts[0], e = pts[3], f = pts[4];
        ticks.current[0]?.setAttribute("points", `${a[0]},${a[1]} ${b[0]},${b[1]}`);
        ticks.current[1]?.setAttribute("points", `${e[0]},${e[1]} ${f[0]},${f[1]}`);
        s.style.transform = `perspective(1200px) rotateX(${st.rx.toFixed(2)}deg) rotateY(${st.ry.toFixed(2)}deg) scale(${(1 - 0.07 * st.m).toFixed(4)})`;
        c.style.setProperty("--gx", `${st.mx}px`); c.style.setProperty("--gy", `${st.my}px`);
        glow.current?.setAttribute("cx", String(st.mx)); glow.current?.setAttribute("cy", String(st.my));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className={`scene-wrap ${className}`}>
      <div className={`scene${morphing ? " is-morphing" : ""}`} ref={scene} style={{ height }}>
        <div className="card" ref={card}>
          <div className="glare" aria-hidden />
          <div className="card-inner" ref={inner}>{children}</div>
          <div className="overlay" aria-hidden>{overlay}</div>
        </div>
        <svg className="card-border" ref={svg} aria-hidden preserveAspectRatio="none">
          <defs>
            <radialGradient id={`g${gid}`} ref={glow} gradientUnits="userSpaceOnUse" r="220" cx="-999" cy="-999">
              <stop offset="0" stopColor="#7dd3fc" stopOpacity="1" />
              <stop offset="1" stopColor="#7dd3fc" stopOpacity="0" />
            </radialGradient>
          </defs>
          <polygon ref={el => { polys.current[0] = el; }} className="b-base" pathLength={1} />
          <polygon ref={el => { polys.current[1] = el; }} className="b-glow" pathLength={1} stroke={`url(#g${gid})`} />
          <polygon ref={el => { polys.current[2] = el; }} className="b-run" pathLength={1} />
          <polyline ref={el => { ticks.current[0] = el; }} className="b-tick" />
          <polyline ref={el => { ticks.current[1] = el; }} className="b-tick b-tick--gold" />
        </svg>
      </div>
    </div>
  );
}
