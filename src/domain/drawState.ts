/**
 * Draw states of the public API v1 (`Draw.state`). The contracts PR checks
 * this list against the generated contract types.
 */
export const DRAW_STATES = ["published", "pending", "under_review", "withheld", "missing", "cancelled"] as const;
export type DrawState = (typeof DRAW_STATES)[number];

/** Numbers may be shown only for published draws (backend FRONTEND_INTEGRATION.md rule 3). */
export function mayShowNumbers(state: DrawState): boolean {
  return state === "published";
}
