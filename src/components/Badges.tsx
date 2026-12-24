import type { DrawState, Result } from "../api/types";
import { displayVerification } from "../domain/drawView";
import { DRAW_STATE_COPY, type Tone } from "../domain/labels";
import { useT } from "../i18n";
import { IconBan, IconCheck, IconHourglass, IconQuestion, IconSearchDoc } from "./icons";

const STATE_ICON: Record<DrawState, typeof IconCheck> = {
  published: IconCheck, pending: IconHourglass, under_review: IconSearchDoc, withheld: IconSearchDoc, missing: IconQuestion, cancelled: IconBan
};

function toneClass(tone: Tone): string {
  return `badge--${tone}`;
}

export function DrawStateBadge({ state }: { state: DrawState }) {
  const t = useT();
  const copy = DRAW_STATE_COPY[state];
  const Icon = STATE_ICON[state];
  return (
    <span className={`badge ${toneClass(copy.tone)}`} title={t(`r.state.${state}.detail`)} data-state={state}>
      {state === "pending" ? <span className="pulse" aria-hidden="true" /> : <Icon />}
      {t(`r.state.${state}`)}
    </span>
  );
}

export function MockBadge() {
  return (
    <span className="badge badge--mock" title="Generated for development. Not a real lottery result.">
      Synthetic
    </span>
  );
}

/** Green tick for a verified result; nothing for any other. `compact` shows the tick alone. */
export function VerifiedTick({ result, compact = false }: { result: Result; compact?: boolean }) {
  if (displayVerification(result) !== "verified") return null;
  const how = result.provenance.verification_level === "official_document" ? "Verified: matches the official Gazette" : "Verified result";
  return (
    <span className={`verified${compact ? " verified--compact" : ""}`} title={how} data-testid="verified">
      <i aria-hidden="true"><IconCheck /></i>
      {compact ? <span className="visually-hidden">{how}</span> : how}
    </span>
  );
}
