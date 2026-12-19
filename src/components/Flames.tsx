import type { CSSProperties } from "react";

/** Flame tongues rising from the bottom of a box (decorative, CSS only). */
const TONGUES = [
  { s: 0.75, d: 0, x: 10 },
  { s: 1.05, d: 0.3, x: 24 },
  { s: 0.85, d: 0.55, x: 37 },
  { s: 1.25, d: 0.12, x: 50 },
  { s: 0.9, d: 0.42, x: 63 },
  { s: 1.1, d: 0.22, x: 76 },
  { s: 0.7, d: 0.6, x: 90 }
];

export function Flames() {
  return (
    <span className="flames" aria-hidden="true">
      <span className="flames__heat" />
      {TONGUES.map((t, i) => (
        <i key={i} style={{ "--s": t.s, "--d": `${t.d}s`, "--x": `${t.x}%` } as CSSProperties} />
      ))}
    </span>
  );
}
