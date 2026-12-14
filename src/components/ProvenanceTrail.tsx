import type { CSSProperties } from "react";
import type { Result } from "../api/types";
import { displayVerification, unapprovedBasisCount } from "../domain/drawView";
import { AUTHORITY_COPY, ESTABLISHED_BY_COPY, LEVEL_COPY, MEDIUM_COPY } from "../domain/labels";
import { formatDateTime } from "../domain/time";
import { VerificationBadge } from "./Badges";

/**
 * Animated path from sources to the published verification, drawn only from
 * result.provenance. Earlier versions are shown as a count (the contract does
 * not expose their history), never as invented steps.
 */
export function ProvenanceTrail({ result }: { result: Result }) {
  const p = result.provenance;
  const unapproved = unapprovedBasisCount(result);
  const earlier = p.version - 1;
  const verification = displayVerification(result);
  return (
    <ol className="trail" aria-label="Provenance trail" data-testid="provenance-trail">
      <li className="trail__step" style={{ "--s": 0 } as CSSProperties}>
        <span className="trail__label">Sources</span>
        <div className="trail__chips">
          {p.sources.map((s) => (
            <span key={s.id} className="trail__chip">
              {s.name}
              <small>
                {AUTHORITY_COPY[s.authority]} · {MEDIUM_COPY[s.medium]}
              </small>
            </span>
          ))}
          {unapproved > 0 ? (
            <span className="trail__chip trail__chip--muted">
              {unapproved} not currently approved
              <small>not named, not counted for verification</small>
            </span>
          ) : null}
          {p.sources.length === 0 && unapproved === 0 ? <span className="trail__chip trail__chip--muted">No approved source listed</span> : null}
        </div>
      </li>
      <li className="trail__step" style={{ "--s": 1 } as CSSProperties}>
        <span className="trail__label">Observations</span>
        <span className="trail__value">{p.basis_observation_count} in the basis</span>
      </li>
      <li className="trail__step" style={{ "--s": 2 } as CSSProperties}>
        <span className="trail__label">Canonical version</span>
        <span className={`trail__version${earlier > 0 ? " trail__version--stacked" : ""}`} style={{ "--stack": Math.min(earlier, 2) } as CSSProperties}>
          <b className="mono">v{p.version}</b> {ESTABLISHED_BY_COPY[p.established_by].toLowerCase()}
          <small>
            <time dateTime={p.established_at}>{formatDateTime(p.established_at, result.time_zone)}</time>
            {earlier > 0 ? ` · ${earlier} earlier ${earlier === 1 ? "version" : "versions"}` : ""}
          </small>
        </span>
      </li>
      <li className="trail__step trail__step--end" style={{ "--s": 3 } as CSSProperties}>
        <span className="trail__label">Published as</span>
        <span className="trail__value">
          <VerificationBadge verification={verification} /> <small>{LEVEL_COPY[p.verification_level]}</small>
        </span>
      </li>
    </ol>
  );
}
