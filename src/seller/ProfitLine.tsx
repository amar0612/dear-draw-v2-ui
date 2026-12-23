import { useState } from "react";
import { formatRupees } from "../ledger/domain";
import type { ProfitPoint } from "./domain";

const W = 300;
const H = 100;
const signed = (n: number) => `${n > 0 ? "+" : ""}${formatRupees(n)}`;

/** Profit so far, day by day. Slide along it to read any day; every figure is also in the table or the list below it. */
export function ProfitLine({ points, unit, table = true }: { points: ProfitPoint[]; unit: "day" | "draw" | "week" | "month"; table?: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const last = points.length - 1;
  const i = at === null ? last : Math.min(at, last);
  const p = points[i];
  if (!p) return null;
  const totals = points.map((x) => x.total);
  const lo = Math.min(0, ...totals);
  const span = Math.max(0, ...totals) - lo || 1;
  const x = (k: number) => ((k + 1) / points.length) * W;
  const y = (v: number) => H - 6 - ((v - lo) / span) * (H - 12);
  const path = `M0 ${y(0).toFixed(1)}${points.map((q, k) => `L${x(k).toFixed(1)} ${y(q.total).toFixed(1)}`).join("")}`;
  return (
    <div className="pline">
      <p className="pline__read"><span>{p.label}</span><b>{signed(p.total)}</b><small>{signed(p.amount)} this {unit}</small></p>
      <div className="pline__plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="pline-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path d={`${path}L${W} ${y(0).toFixed(1)}Z`} fill="url(#pline-fill)" />
          <path className="pline__zero" d={`M0 ${y(0).toFixed(1)}H${W}`} />
          <path className="pline__path" d={path} />
        </svg>
        <i aria-hidden="true" style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(p.total) / H) * 100}%` }} />
        <input type="range" min={0} max={last} value={i} aria-label="Profit so far" aria-valuetext={`${p.label}: ${signed(p.total)}`} onChange={(e) => setAt(Number(e.target.value))} />
      </div>
      {table ? <details>
        <summary>See every {unit}</summary>
        <table>
          <thead><tr><th scope="col">{unit === "day" ? "Day" : "Draw"}</th><th scope="col">Profit</th><th scope="col">So far</th></tr></thead>
          <tbody>{points.map((q) => <tr key={q.key}><th scope="row">{q.label}</th><td data-loss={q.amount < 0 || undefined}>{signed(q.amount)}</td><td>{signed(q.total)}</td></tr>)}</tbody>
        </table>
      </details> : null}
    </div>
  );
}
