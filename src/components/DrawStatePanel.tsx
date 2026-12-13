import type { DrawState } from "../api/types";
import { DRAW_STATE_COPY } from "../domain/labels";
import { DrawStateBadge } from "./Badges";

/** Shown in place of numbers for every state other than published. It never takes a result. */
export function DrawStatePanel({ state, extra }: { state: Exclude<DrawState, "published">; extra?: string }) {
  const copy = DRAW_STATE_COPY[state];
  return (
    <div className={`state-panel state-panel--${copy.tone}`} data-testid="draw-state-panel" data-state={state}>
      <div className="state-panel__title">
        <DrawStateBadge state={state} />
      </div>
      <p className="state-panel__text">
        {copy.detail}
        {state === "under_review" || state === "withheld" ? " No numbers are shown for this draw until then." : ""}
        {extra ? ` ${extra}` : ""}
      </p>
    </div>
  );
}

export function InconsistentPanel() {
  return (
    <div className="state-panel state-panel--caution" data-testid="draw-state-panel" data-state="inconsistent">
      <p className="state-panel__title">Result temporarily unavailable</p>
      <p className="state-panel__text">This draw is marked published, but its result could not be loaded. No numbers are shown.</p>
    </div>
  );
}
