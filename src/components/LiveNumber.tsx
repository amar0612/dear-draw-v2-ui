import type { CSSProperties } from "react";

/**
 * Reveals a published entry character by character with a scan sweep.
 * Only the real characters are ever drawn (no random "rolling" digits), so a
 * frame caught mid-animation never shows a wrong number. Screen readers get
 * the whole value once. Re-keyed on value, so a newly published result
 * animates in when it arrives.
 */
export function LiveNumber({ value, size = "hero", testId }: { value: string; size?: "hero" | "lg" | "md"; testId?: string }) {
  return (
    <span key={value} className={`live-number live-number--${size}`} data-testid={testId}>
      <span className="visually-hidden">{value}</span>
      <span className="live-number__chars" aria-hidden="true">
        {[...value].map((ch, i) => (
          <span key={i} className={ch === " " ? "live-number__gap" : "live-number__char"} style={{ "--i": i } as CSSProperties}>
            {ch === " " ? " " : ch}
          </span>
        ))}
      </span>
      <span className="live-number__scan" aria-hidden="true" />
    </span>
  );
}
