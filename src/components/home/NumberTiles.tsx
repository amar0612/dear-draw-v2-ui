import type { CSSProperties } from "react";
import "./tiles.css";

/**
 * A published number on flip tiles. Each tile turns over from blank
 * to its real character, so no frame ever shows a digit that is not in the
 * result. Screen readers get the whole number once.
 */
export function NumberTiles({ value, label, testId }: { value: string; label?: string; testId?: string }) {
  return (
    <span key={value} className="tiles" data-testid={testId}>
      <span className="visually-hidden">{label ? `${label}: ` : ""}{value}</span>
      <span className="tiles__row" aria-hidden="true">
        {[...value].map((ch, i) => (ch === " " ? <i key={i} className="tiles__gap" /> : <b key={i} style={{ "--i": i } as CSSProperties}>{ch}</b>))}
      </span>
    </span>
  );
}
