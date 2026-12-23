import { useState } from "react";
import "./insights.css";

/** Share of published entries ending in each digit, against the even 10% each would have. */
export function DigitChart({ counts }: { counts: number[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const share = counts.map((c) => (c / total) * 100);
  const top = Math.max(...share, 10) * 1.12;
  const pct = (n: number) => `${n.toFixed(1)}%`;
  return (
    <section className="card digits">
      <h2 className="card__title">Which digit do numbers end in?</h2>
      <p className="card__meta">Share of {total.toLocaleString("en-IN")} published numbers, by last digit.</p>
      <div className="digits__plot">
        <span className="digits__even" style={{ bottom: `${(10 / top) * 100}%` }} />
        {share.map((s, d) => (
          <button key={d} type="button" aria-label={`Ends in ${d}: ${pct(s)}, ${counts[d]} numbers`} aria-pressed={picked === d} onClick={() => setPicked(picked === d ? null : d)}>
            <i style={{ height: `${(s / top) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="digits__axis" aria-hidden="true">{share.map((_, d) => <b key={d}>{d}</b>)}</div>
      <p className="digits__read" aria-live="polite">
        {picked === null ? `Dashed line: an even 10% each. The real shares run from ${pct(Math.min(...share))} to ${pct(Math.max(...share))}.` : `Ends in ${picked}: ${pct(share[picked] ?? 0)}, or ${(counts[picked] ?? 0).toLocaleString("en-IN")} numbers.`}
      </p>
    </section>
  );
}
