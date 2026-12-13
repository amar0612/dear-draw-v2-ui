import type { DrawState, Verification } from "../api/types";
import { DRAW_STATE_COPY, VERIFICATION_COPY, type Tone } from "../domain/labels";
import { IconAlert, IconBan, IconCheck, IconHourglass, IconQuestion, IconSearchDoc, IconShieldCheck } from "./icons";

const STATE_ICON: Record<DrawState, typeof IconCheck> = {
  published: IconCheck, pending: IconHourglass, under_review: IconSearchDoc, withheld: IconSearchDoc, missing: IconQuestion, cancelled: IconBan
};

function toneClass(tone: Tone): string {
  return `badge--${tone}`;
}

export function DrawStateBadge({ state }: { state: DrawState }) {
  const copy = DRAW_STATE_COPY[state];
  const Icon = STATE_ICON[state];
  return (
    <span className={`badge ${toneClass(copy.tone)}`} title={copy.detail} data-state={state}>
      {state === "pending" ? <span className="pulse" aria-hidden="true" /> : <Icon />}
      {copy.label}
    </span>
  );
}

export function VerificationBadge({ verification, compact = false }: { verification: Verification; compact?: boolean }) {
  const copy = VERIFICATION_COPY[verification];
  const verified = verification === "verified";
  return (
    <span className={`badge ${verified ? "badge--positive" : "badge--provisional"}${compact ? " badge--icon" : ""}`} title={`${copy.label}: ${copy.detail}`} data-verification={verification}>
      {verified ? <IconShieldCheck /> : <IconAlert />}
      {compact ? <span className="visually-hidden">{copy.label}</span> : copy.label}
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
