import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { useRestOffscreen } from "../../hooks/useRestOffscreen";
import { useT } from "../../i18n";
import { ShowSound, soundOn } from "../show/sound";
import { StageArt, type StageTone } from "./StageArt";
import "./stage.css";

interface Spark { id: number; x: number; y: number; seed: number }

const SWIPE = 60;
/** Marigold petals at noon, wind-horse papers at dusk. After dark a touch lights a lantern instead. */
const BITS = Array.from({ length: 14 }, (_, i) => i);
const calm = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The scene at the top of a draw page. Each draw has its own place: a
 * Nagaland village at noon, Sikkim's peaks at dusk, a bonfire after dark.
 * Touching the sky answers with petals, papers or a lantern; swiping
 * sideways steps a day. Both only repeat or decorate what the page's
 * buttons do, so nothing depends on them.
 */
export function DrawStage({ tone, onSwipe, children }: { tone: StageTone; onSwipe?: (by: 1 | -1) => void; children: ReactNode }) {
  const t = useT();
  const [sparks, setSparks] = useState<Spark[]>([]);
  const down = useRef<{ x: number; y: number } | null>(null);
  const count = useRef(0);
  const scene = useRef<HTMLElement>(null);
  useRestOffscreen(scene);
  const [found, setFound] = useState(false);
  const audio = useRef<ShowSound | null>(null);
  useEffect(() => () => { audio.current?.close(); audio.current = null; }, [tone]);

  function onDown(e: PointerEvent<HTMLElement>) {
    down.current = (e.target as Element).closest("a, button, input, label") ? null : { x: e.clientX, y: e.clientY };
  }
  function onUp(e: PointerEvent<HTMLElement>) {
    const from = down.current;
    down.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) return onSwipe?.(dx < 0 ? 1 : -1);
    if (Math.hypot(dx, dy) > 12 || calm()) return;
    setFound(true);
    const r = e.currentTarget.getBoundingClientRect();
    const id = ++count.current;
    if (soundOn()) (audio.current ??= new ShowSound(tone, false)).step(id * 3);
    setSparks((s) => [...s.slice(-7), { id, x: e.clientX - r.left, y: e.clientY - r.top, seed: id * 47 }]);
  }
  const done = (id: number) => setSparks((s) => s.filter((k) => k.id !== id));

  return (
    <header ref={scene} className="stage" data-tone={tone} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }}>
      <StageArt tone={tone} />
      <div className="stage__sparks" aria-hidden="true">
        {sparks.map((s) => (
          <span key={s.id} style={{ left: s.x, top: s.y }}>
            {tone === "night" ? (
              <span className="lantern lantern--lit" data-testid="spark" onAnimationEnd={() => done(s.id)} />
            ) : (
              BITS.map((i) => (
                <i key={i} data-testid={i ? undefined : "spark"} onAnimationEnd={i === BITS.length - 1 ? () => done(s.id) : undefined}
                  style={{ "--x": `${Math.round(Math.cos(i * 0.449 + s.seed) * (46 + (i % 4) * 20))}px`, "--y": `${Math.round(Math.sin(i * 0.449 + s.seed) * (40 + (i % 3) * 18) - 40)}px`, "--r": `${(i * 83 + s.seed) % 360}deg` } as CSSProperties} />
              ))
            )}
          </span>
        ))}
      </div>
      {found ? null : <span className="stage__hint" aria-hidden="true">{t("r.tapSky")}</span>}
      {children}
    </header>
  );
}
