import { useState } from "react";
import { formatRupees } from "../ledger/domain";
import { share } from "./analysis";

/** The ledger's charts. Each figure is also written out as text, so nothing depends on colour or on seeing the shape. */

const nice = (max: number) => { const p = 10 ** Math.floor(Math.log10(max || 1)); return ([1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((x) => x * p >= max) ?? 10) * p; };
const short = (n: number) => (n >= 100_000 ? `${+(n / 100_000).toFixed(1)}L` : n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : `${n}`);

export interface Pair { key: string; label: string; tick: string; sales: number; cost: number }
/** Sales beside ticket cost. Slide along it to read any bar. */
export function SalesBars({ items, unit }: { items: Pair[]; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  const last = items.length - 1;
  const i = at === null ? last : Math.min(at, last);
  const x = items[i];
  if (!x) return null;
  const top = nice(Math.max(...items.flatMap((p) => [p.sales, p.cost])));
  const every = Math.ceil(items.length / 6);
  const text = (p: Pair) => `${p.label}: sales ${formatRupees(p.sales)}, tickets cost ${formatRupees(p.cost)}`;
  return (
    <div className="bank-bars">
      <p className="bank-bars__at">{x.label}</p>
      <ul className="bank-legend"><li data-c="1">Sales <b>{formatRupees(x.sales)}</b></li><li data-c="2">Ticket cost <b>{formatRupees(x.cost)}</b></li></ul>
      <div className="bank-bars__plot">
        <div className="bank-bars__grid" aria-hidden="true">{[1, 0.5, 0].map((g) => <span key={g}>{short(top * g)}</span>)}</div>
        <div className="bank-bars__cols" aria-hidden="true" data-n={items.length > 8 ? "many" : undefined}>
          {items.map((p, k) => <div key={p.key} data-on={k === i || undefined}><i data-c="1" style={{ height: `${(p.sales / top) * 100}%` }} /><i data-c="2" style={{ height: `${(p.cost / top) * 100}%` }} /></div>)}
        </div>
        {items.length > 1 ? <input type="range" min={0} max={last} value={i} aria-label={`Sales and cost by ${unit}`} aria-valuetext={text(x)} onChange={(e) => setAt(Number(e.target.value))} /> : null}
      </div>
      <div className="bank-bars__ticks" aria-hidden="true">{items.map((p, k) => <span key={p.key}>{(last - k) % every === 0 ? p.tick : ""}</span>)}</div>
      <ul className="visually-hidden">{items.map((p) => <li key={p.key}>{text(p)}</li>)}</ul>
    </div>
  );
}

const R = 42;
const ROUND = 2 * Math.PI * R;
/** Where the tickets went, as a ring with its own table. */
export function TicketRing({ parts, whole }: { parts: { label: string; n: number; c: number }[]; whole: number }) {
  const live = parts.filter((p) => p.n);
  return (
    <div className="bank-ringbox">
      <div>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {live.map((p, i) => {
            const from = live.slice(0, i).reduce((s, q) => s + q.n, 0) / whole;
            const len = Math.max(1, (p.n / whole) * ROUND - (live.length > 1 ? 2 : 0));
            return <circle key={p.label} data-c={p.c} cx="50" cy="50" r={R} strokeDasharray={`${len} ${ROUND - len}`} strokeDashoffset={-from * ROUND} />;
          })}
        </svg>
        <p><b>{whole.toLocaleString("en-IN")}</b>bought</p>
      </div>
      <ul>{parts.map((p) => <li key={p.label} data-c={p.c}><span>{p.label}</span><small>{share(p.n, whole)}%</small><b>{p.n.toLocaleString("en-IN")}</b></li>)}</ul>
    </div>
  );
}

export interface Bar { key: string; label: string; sub?: string; value: string; part: number; strong?: boolean }
/** Named bars, longest first or in their own order. The value is written on each. */
export function NamedBars({ items, label, of }: { items: Bar[]; label: string; /** What a full bar stands for; the largest item if left out. */ of?: number }) {
  const max = of ?? Math.max(1, ...items.map((x) => x.part));
  return (
    <ul className="bank-hbars" aria-label={label}>
      {items.map((x) => <li key={x.key} data-strong={x.strong || undefined}><p><span>{x.label}</span><b>{x.value}</b></p><div aria-hidden="true"><i style={{ width: `${(x.part / max) * 100}%` }} /></div>{x.sub ? <small>{x.sub}</small> : null}</li>)}
    </ul>
  );
}
