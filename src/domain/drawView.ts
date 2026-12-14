import type { Draw, DrawDetail, DrawState, Result, Verification } from "../api/types";

/**
 * The only route from an API response to numbers on screen.
 *
 * Numbers are shown only when draw.state is "published" AND a result is
 * present for that same draw (FRONTEND_INTEGRATION.md rule 3). Any other
 * state yields a view with no result at all, even if the response carried
 * one, so a component cannot render numbers for pending, withheld,
 * under_review, missing or cancelled draws by mistake.
 */
export type DrawView =
  | { kind: "published"; draw: Draw; result: Result }
  | { kind: "no_result"; draw: Draw; state: Exclude<DrawState, "published"> }
  /** Published but the result is absent or belongs to another draw: show nothing, report unavailable. */
  | { kind: "inconsistent"; draw: Draw };

export function toDrawView(detail: DrawDetail): DrawView {
  const { draw, result } = detail;
  if (draw.state !== "published") return { kind: "no_result", draw, state: draw.state };
  if (!result || result.draw_id !== draw.draw_id || !hasEntries(result)) return { kind: "inconsistent", draw };
  return { kind: "published", draw, result };
}

function hasEntries(r: Result): boolean {
  return Array.isArray(r.tiers) && r.tiers.length > 0 && r.tiers.every((t) => Array.isArray(t.entries) && t.entries.length > 0);
}

/**
 * Verification as displayed. Only the exact value "verified" is shown as
 * verified; anything else (including a value this build does not know) is
 * shown as provisional. Nothing is ever upgraded.
 */
export function displayVerification(r: Pick<Result, "verification">): Verification {
  return r.verification === "verified" ? "verified" : "provisional";
}

/** Approved sources listed vs. all basis observations: the rest come from sources not currently approved. */
export function unapprovedBasisCount(r: Result): number {
  return Math.max(0, r.provenance.basis_observation_count - r.provenance.sources.length);
}

/** The first tier in contract order, used as the headline. Tier order is never changed. */
export function headlineTier(r: Result) {
  return r.tiers[0];
}
