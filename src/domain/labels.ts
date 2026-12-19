import type { DrawState, Provenance, Source, Verification } from "../api/types";

export type Tone = "positive" | "caution" | "info" | "critical" | "muted";

export const DRAW_STATE_COPY: Record<DrawState, { label: string; detail: string; tone: Tone }> = {
  published: { label: "Published", detail: "The result is published.", tone: "positive" },
  pending: { label: "Awaiting result", detail: "No result has been published for this draw yet.", tone: "info" },
  under_review: { label: "Under review", detail: "Sources disagree. The result is being checked and will appear once it is resolved.", tone: "caution" },
  withheld: { label: "Being checked", detail: "A result exists but cannot be shown under the publication rules right now.", tone: "caution" },
  missing: { label: "Missing", detail: "No result was found in time for this draw.", tone: "critical" },
  cancelled: { label: "Cancelled", detail: "This draw did not take place.", tone: "muted" }
};

export const VERIFICATION_COPY: Record<Verification, { label: string; detail: string }> = {
  verified: { label: "Verified", detail: "At least two approved sources agree, or an operator or official document verified it." },
  provisional: { label: "Provisional", detail: "Fewer than two approved sources agree. This result can still change." }
};

export const LEVEL_COPY: Record<Provenance["verification_level"], string> = {
  single_source: "Single source",
  multi_source: "Multiple sources",
  manual_verified: "Operator verified",
  official_document: "Official document"
};

export const ESTABLISHED_BY_COPY: Record<Provenance["established_by"], string> = {
  rules: "Automatic, from source observations",
  operator: "Recorded operator decision"
};

export const AUTHORITY_COPY: Record<Source["authority"], string> = { official: "Official", secondary: "Secondary", internal: "Internal" };

export const MEDIUM_COPY: Record<Source["medium"], string> = {
  api: "API", html: "Web page", pdf: "PDF document", manual: "Manual entry", legacy_archive: "Legacy archive"
};

export function versionNote(version: number): string | null {
  return version > 1 ? `Version ${version}: corroborated or corrected since first published. This is not an error.` : null;
}
