import type { Result } from "../api/types";

/** What a result alert says. Shared by the push worker and the in-app demo. */
export interface AlertMessage {
  title: string;
  body: string;
  /** Same-origin path the notification opens. */
  url: string;
  /** Replaces an earlier alert for the same draw instead of stacking. */
  tag: string;
}

/**
 * Alerts never carry numbers: a notification cannot be corrected after it is
 * sent, while the result page always shows the current state and verification.
 */
export function alertFor(result: Result, demo = false): AlertMessage {
  const verified = result.verification === "verified";
  return {
    title: `${demo ? "Demo · " : ""}${result.draw_name} result is out`,
    body: `${verified ? "Verified result." : "Provisional result, still being confirmed."} Tap to open the full result sheet.${demo ? " Synthetic data, not a real result." : ""}`,
    url: `/draws/${encodeURIComponent(result.draw_id)}`,
    tag: result.draw_id
  };
}
