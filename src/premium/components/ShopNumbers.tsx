import { useState, type CSSProperties } from "react";
import { availableIn } from "../availability";
import { findAsk, pad5, type Ask } from "../asks";
import type { StockBatch } from "../receipt";
import "./numbers.css";

/** Numbers shown before "Show all". */
const FIRST = 24;
const SAY = { wait: "asked, waiting", yes: "the shop said yes", no: "the shop said no" } as const;

/** One bundle's numbers as small tickets in the look of the shop's theme. */
export function ShopNumbers({ batch: b, theme, asks, highlight, picked, onPick }: {
  batch: StockBatch; theme: string; asks: Ask[]; highlight: number | null; picked: number | null;
  /** Left out: the numbers are only shown. */
  onPick?: ((n: number) => void) | undefined;
}) {
  const [all, setAll] = useState(false);
  const free = availableIn(b);
  const total = b.to - b.from + 1;
  // The number searched for comes first.
  const sorted = [...free].sort((x, y) => Number(y === highlight) - Number(x === highlight) || x - y);
  const shown = all ? sorted : sorted.slice(0, FIRST);
  const sold = [...b.sold].sort((x, y) => x - y);
  return (
    <section className="tn" data-theme={theme} data-hit={(highlight !== null && free.includes(highlight)) || undefined} aria-label={`Series ${b.series}`}>
      <header>
        <b>{b.series}</b>
        <p>{free.length ? <><strong>{free.length} left</strong> of {total} numbers</> : <strong>Sold out</strong>}<small>{b.perNumber} {b.perNumber === 1 ? "ticket" : "tickets"} of each</small></p>
      </header>
      {free.length ? <i className="tn__bar" style={{ "--k": free.length / total } as CSSProperties} aria-hidden="true" /> : null}
      {free.length ? (
        <ul className="tn__grid">
          {shown.map((n, i) => {
            const ask = findAsk(asks, b.series, n);
            const state = ask ? ask.reply ?? "wait" : undefined;
            const s = pad5(n);
            const face = <><span>{s.slice(0, 3)}</span><b>{s.slice(3)}</b></>;
            return (
              <li key={n} style={{ "--i": Math.min(i, FIRST) } as CSSProperties}>
                {onPick ? (
                  <button type="button" className="tn__no" data-state={state} data-hit={n === highlight || undefined} aria-pressed={n === picked} aria-label={`${b.series} ${s}${state ? `, ${SAY[state]}` : ""}`} onClick={() => onPick(n)}>{face}</button>
                ) : <span className="tn__no">{face}</span>}
              </li>
            );
          })}
        </ul>
      ) : null}
      {free.length > FIRST ? <button type="button" className="tn__more" onClick={() => setAll((v) => !v)}>{all ? "Show fewer" : `Show all ${free.length} numbers`}</button> : null}
      {sold.length ? (
        <details className="tn__sold">
          <summary>{sold.length} sold</summary>
          <p>{sold.map((n) => <s key={n}>{pad5(n)}</s>)}</p>
        </details>
      ) : null}
    </section>
  );
}
