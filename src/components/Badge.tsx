import type { ReactNode } from "react";
import styles from "./Badge.module.css";

export type Tone = "verified" | "warning" | "quarantined" | "error" | "unknown" | "live" | "muted" | "neutral";

export interface BadgeProps {
  tone: Tone;
  icon: ReactNode;
  label: string;
  /** Longer explanation, exposed as a tooltip and to assistive technology. */
  detail?: string;
  "data-testid"?: string;
}

/** Meaning never relies on colour alone: every badge has an icon and a text label. */
export function Badge({ tone, icon, label, detail, ...rest }: BadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`} title={detail} {...rest}>
      {icon}
      <span>{label}</span>
      {detail ? <span className="visually-hidden">: {detail}</span> : null}
    </span>
  );
}
