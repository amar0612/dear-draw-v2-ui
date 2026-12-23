import type { DrawState } from "../api/types";

export type Tone = "positive" | "caution" | "info" | "critical" | "muted";

export const DRAW_STATE_COPY: Record<DrawState, { label: string; detail: string; tone: Tone }> = {
  published: { label: "Published", detail: "The result is published.", tone: "positive" },
  pending: { label: "Awaiting result", detail: "No result has been published for this draw yet.", tone: "info" },
  under_review: { label: "Under review", detail: "Sources disagree. The result is being checked and will appear once it is resolved.", tone: "caution" },
  withheld: { label: "Being checked", detail: "A result exists but cannot be shown under the publication rules right now.", tone: "caution" },
  missing: { label: "Missing", detail: "No result was found in time for this draw.", tone: "critical" },
  cancelled: { label: "Cancelled", detail: "This draw did not take place.", tone: "muted" }
};
