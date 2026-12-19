import type { ReactNode } from "react";
import styles from "./Banner.module.css";

export interface BannerProps {
  tone: "info" | "warning" | "error" | "neutral";
  icon: ReactNode;
  children: ReactNode;
  /** "status" for polite announcements, "alert" for errors needing attention, "note" otherwise. */
  role?: "status" | "alert" | "note";
  "data-testid"?: string;
}

export function Banner({ tone, icon, children, role = "note", ...rest }: BannerProps) {
  return (
    <div className={`${styles.banner} ${styles[tone]}`} role={role} {...rest}>
      {icon}
      <div className={styles.body}>{children}</div>
    </div>
  );
}
