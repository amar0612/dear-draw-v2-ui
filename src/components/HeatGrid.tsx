import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { numberPath } from "../domain/numberHistory";

import { HEAT_STEPS, heatColor } from "../domain/heat";

/**
 * 100 × 100 grid of the 4-digit entries 0000–9999: row = first two digits,
 * column = last two. Each cell is shaded by how often that entry appears in
 * the published results scanned. Hover or tap a cell to open its history.
 * The ranked lists next to it carry the same data as text.
 */
export function HeatGrid({ counts, label }: { counts: Uint32Array; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [hover, setHover] = useState<{ n: number; x: number; y: number } | null>(null);
  const seen = useMemo(() => counts.reduce((a, c) => a + (c > 0 ? 1 : 0), 0), [counts]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      const size = canvas.clientWidth || 300;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cell = size / 100;
      const gap = cell > 4 ? 1 : 0;
      ctx.clearRect(0, 0, size, size);
      for (let n = 0; n < 10000; n++) {
        ctx.fillStyle = heatColor(counts[n] ?? 0);
        ctx.fillRect((n % 100) * cell, Math.floor(n / 100) * cell, cell - gap, cell - gap);
      }
    };
    draw();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(draw) : null;
    ro?.observe(canvas);
    return () => ro?.disconnect();
  }, [counts]);

  function cellAt(clientX: number, clientY: number): number | null {
    const c = canvasRef.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const col = Math.floor(((clientX - r.left) / r.width) * 100);
    const row = Math.floor(((clientY - r.top) / r.height) * 100);
    if (col < 0 || col > 99 || row < 0 || row > 99) return null;
    return row * 100 + col;
  }

  const entry = (n: number) => String(n).padStart(4, "0");

  return (
    <figure className="heat" ref={wrapRef}>
      <div className="heat__frame">
        <div className="heat__cols" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => <span key={i}>{String(i * 10).padStart(2, "0")}</span>)}
        </div>
        <div className="heat__rows" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => <span key={i}>{String(i * 10).padStart(2, "0")}</span>)}
        </div>
        <canvas
          ref={canvasRef}
          className="heat__canvas"
          role="img"
          aria-label={`${label}: ${seen} of 10,000 four-digit entries appeared at least once. Use the lists or the number search for details.`}
          onMouseMove={(e) => {
            const n = cellAt(e.clientX, e.clientY);
            const wrap = wrapRef.current?.getBoundingClientRect();
            setHover(n === null || !wrap ? null : { n, x: e.clientX - wrap.left, y: e.clientY - wrap.top });
          }}
          onMouseLeave={() => setHover(null)}
          onClick={(e) => {
            const n = cellAt(e.clientX, e.clientY);
            if (n !== null) navigate(numberPath(entry(n)));
          }}
        />
        {hover ? (
          <span className="heat__tip" style={{ left: hover.x, top: hover.y }} aria-hidden="true">
            <b className="mono">{entry(hover.n)}</b> · {counts[hover.n] ?? 0}×
          </span>
        ) : null}
      </div>
      <figcaption className="heat__legend">
        <span>Appearances</span>
        {HEAT_STEPS.map((c, i) => (
          <span key={c} className="heat__key">
            <i style={{ background: c }} />
            {i === HEAT_STEPS.length - 1 ? `${i}+` : i}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
