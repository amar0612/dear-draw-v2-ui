import { useEffect, useRef } from "react";
import type { StageTone } from "../stage/StageArt";
import { kites } from "./kites";
import { lake } from "./lake";
import type { Painter } from "./painting";
import { ropeway } from "./ropeway";

const PLACES: Record<StageTone, () => Painter> = { sun: kites, dusk: ropeway, night: lake };

/** The place each draw happens in. It moves with the draw, and shifts as a phone tilts or a pointer moves. */
export function Scene({ tone, fill, finale, still }: { tone: StageTone; fill: number; finale: boolean; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ fill, finale });
  useEffect(() => { live.current = { fill, finale }; }, [fill, finale]);

  useEffect(() => {
    const canvas = ref.current;
    const out = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !out) return;
    const paint = PLACES[tone]();
    let ratio = Math.min(1.5, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const size = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    };
    size();
    const started = performance.now();
    let last = started;
    let ended: number | null = null;
    let slow = 0;
    let frame = 0;
    let eased = still ? 1 : 0;
    let look = 0;
    let aim = 0;
    const draw = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      // On a phone that cannot keep up, fewer pixels look better than a stutter.
      slow = now - last > 26 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.75); slow = 0; size(); }
      last = now;
      eased += (live.current.fill - eased) * Math.min(1, 0.022 * dt);
      look += (aim - look) * Math.min(1, 0.06 * dt);
      ended = live.current.finale ? (ended ?? now) : null;
      out.setTransform(ratio, 0, 0, ratio, 0, 0);
      paint({ out, w, h, ratio, t: (now - started) / 1000, dt, fill: eased, end: ended === null ? null : (now - ended) / 1000, look, still });
      if (!still) frame = requestAnimationFrame(draw);
    };
    const resized = () => { size(); if (still) draw(performance.now()); };
    const point = (e: PointerEvent) => { aim = (e.clientX / Math.max(1, w)) * 2 - 1; };
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma !== null) aim = Math.max(-1, Math.min(1, e.gamma / 28)); };
    window.addEventListener("resize", resized);
    if (!still) { window.addEventListener("pointermove", point); window.addEventListener("deviceorientation", tilt); }
    draw(started);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resized);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("deviceorientation", tilt);
    };
  }, [tone, still]);

  return <canvas ref={ref} className="scene" aria-hidden="true" />;
}
