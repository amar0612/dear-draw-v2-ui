import type { HTMLAttributes } from "react";
import styles from "./Numeral.module.css";

export interface NumeralProps extends HTMLAttributes<HTMLSpanElement> {
  /** The number exactly as supplied by the results service; never reformatted. */
  value: string;
  size?: "md" | "lg";
}

/**
 * A winning number in the night style: mono, tabular, in the highlight
 * colour (D15). Gold here marks "this is the number", never a status: the
 * provenance badge next to it carries the status.
 */
export function Numeral({ value, size = "lg", className, ...rest }: NumeralProps) {
  return (
    <span className={[styles.numeral, styles[size], className ?? ""].filter(Boolean).join(" ")} translate="no" {...rest}>
      {value}
    </span>
  );
}
