import type { DrawState } from "../api/types";
import { DRAW_STATE_COPY } from "../domain/labels";
import { useT } from "../i18n";
import { DrawStateBadge } from "./Badges";

/** Shown in place of numbers for every state other than published. It never takes a result. */
export function DrawStatePanel({ state, extra }: { state: Exclude<DrawState, "published">; extra?: string }) {
  const t = useT();
  const copy = DRAW_STATE_COPY[state];
  return (
    <div className={`state-panel state-panel--${copy.tone}`} data-testid="draw-state-panel" data-state={state}>
      <div className="state-panel__title">
        <DrawStateBadge state={state} />
      </div>
      <p className="state-panel__text">
        {t(`r.state.${state}.detail`)}
        {state === "under_review" || state === "withheld" ? ` ${t("r.noNumbers")}` : ""}
        {extra ? ` ${extra}` : ""}
      </p>
    </div>
  );
}

export function InconsistentPanel() {
  const t = useT();
  return (
    <div className="state-panel state-panel--caution" data-testid="draw-state-panel" data-state="inconsistent">
      <p className="state-panel__title">{t("r.inconsistent")}</p>
      <p className="state-panel__text">{t("r.inconsistentText")}</p>
    </div>
  );
}
