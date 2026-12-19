import type { HTMLAttributes } from "react";
import styles from "./Card.module.css";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /**
   * `panel` (default) is the everyday card. `hud` adds the night style's
   * live-colour corner brackets, for featured content such as the next draw.
   */
  variant?: "panel" | "hud";
}

export function Card({ className, variant = "panel", ...rest }: CardProps) {
  return <section className={[styles.card, variant === "hud" ? styles.hud : "", className ?? ""].filter(Boolean).join(" ")} {...rest} />;
}
