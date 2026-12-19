import styles from "./Skeleton.module.css";

/** Decorative placeholder; the surrounding region carries aria-busy and a text label. */
export function Skeleton({ width = "100%", height = "1rem" }: { width?: string; height?: string }) {
  return <span className={styles.skeleton} style={{ width, height }} aria-hidden="true" />;
}
