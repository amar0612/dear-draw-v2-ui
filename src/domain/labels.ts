import type { DrawState } from "../api/types";

export type Tone = "positive" | "caution" | "info" | "critical" | "muted";

/** The words for each state are in src/i18n ("r.state.*"). */
export const DRAW_STATE_COPY: Record<DrawState, { tone: Tone }> = {
  published: { tone: "positive" },
  pending: { tone: "info" },
  under_review: { tone: "caution" },
  withheld: { tone: "caution" },
  missing: { tone: "critical" },
  cancelled: { tone: "muted" }
};
