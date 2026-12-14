import { useNow } from "../../hooks/useNow";

/** "Live · updated 8 s ago": shows the customer data refreshes by itself. */
export function LivePulse({ at, label = "Live" }: { at: number; label?: string }) {
  const now = useNow(1000).getTime();
  const s = Math.max(0, Math.round((now - at) / 1000));
  return (
    <span className="live-pulse" role="status" aria-live="off">
      <i aria-hidden="true" />
      {label} · updated {s < 2 ? "just now" : `${s} s ago`}
    </span>
  );
}
