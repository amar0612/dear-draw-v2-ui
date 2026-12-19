import { DRAW_STATE_COPY, VERIFICATION_COPY } from "../domain/labels";
import { DrawStateBadge, VerificationBadge } from "./Badges";

export function Legend() {
  return (
    <div className="legend">
      <div className="legend__item">
        <VerificationBadge verification="verified" />
        <p className="legend__text">{VERIFICATION_COPY.verified.detail}</p>
      </div>
      <div className="legend__item">
        <VerificationBadge verification="provisional" />
        <p className="legend__text">{VERIFICATION_COPY.provisional.detail} Never treat it as final.</p>
      </div>
      <div className="legend__item">
        <div className="badge-row">
          <DrawStateBadge state="under_review" />
          <DrawStateBadge state="withheld" />
        </div>
        <p className="legend__text">The result is being checked. No numbers are shown until it is resolved.</p>
      </div>
      <div className="legend__item">
        <div className="badge-row">
          <DrawStateBadge state="pending" />
          <DrawStateBadge state="missing" />
          <DrawStateBadge state="cancelled" />
        </div>
        <p className="legend__text">
          {DRAW_STATE_COPY.pending.detail} Missing: {DRAW_STATE_COPY.missing.detail.toLowerCase()} Cancelled: {DRAW_STATE_COPY.cancelled.detail.toLowerCase()}
        </p>
      </div>
    </div>
  );
}
