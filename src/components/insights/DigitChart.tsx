import { useState, type CSSProperties } from "react";
import { Reveal } from "./Reveal";

/** Share of published entries ending in each digit, as beams of light, against the even 10% each would have. */
export function DigitChart({ counts }: { counts: number[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const share = counts.map((c) => (c / total) * 100);
  const top = Math.max(...share, 10) * 1.12;
  const pct = (n: number) => `${n.toFixed(1)}%`;
  return (
    <Reveal className="digits">
      <h2>Which digit do numbers end in?</h2>
      <p>Tap a beam. Taller means more of the {total.toLocaleString("en-IN")} published numbers end in it.</p>
      <div className="beams">
        <div className="beams__plot">
          <span className="beams__even" style={{ bottom: `${(10 / top) * 100}%` }} />
          {share.map((s, d) => (
            <button key={d} type="button" aria-label={`Ends in ${d}: ${pct(s)}, ${counts[d]} numbers`} aria-pressed={picked === d} onClick={() => setPicked(picked === d ? null : d)}>
              <i style={{ height: `${(s / top) * 100}%`, "--i": d } as CSSProperties} />
            </button>
          ))}
        </div>
        <div className="beams__town" aria-hidden="true">{share.map((_, d) => <b key={d}>{d}</b>)}</div>
      </div>
      <p className="beams__read" aria-live="polite">
        {picked === null ? `Almost level: from ${pct(Math.min(...share))} to ${pct(Math.max(...share))}. The dashed line is an even 10% each.` : `${pct(share[picked] ?? 0)} end in ${picked}. That is ${(counts[picked] ?? 0).toLocaleString("en-IN")} numbers.`}
      </p>
    </Reveal>
  );
}
