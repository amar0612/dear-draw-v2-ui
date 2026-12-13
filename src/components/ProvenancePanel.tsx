import type { Result } from "../api/types";
import { displayVerification, unapprovedBasisCount } from "../domain/drawView";
import { AUTHORITY_COPY, ESTABLISHED_BY_COPY, LEVEL_COPY, MEDIUM_COPY, VERIFICATION_COPY, versionNote } from "../domain/labels";
import { formatDateTime } from "../domain/time";
import { VerificationBadge } from "./Badges";

export function ProvenancePanel({ result }: { result: Result }) {
  const p = result.provenance;
  const verification = displayVerification(result);
  const unapproved = unapprovedBasisCount(result);
  const note = versionNote(p.version);
  return (
    <section className="card provenance" aria-labelledby={`prov-${result.draw_id}`}>
      <div className="card__head" style={{ marginBottom: 0 }}>
        <div>
          <p className="eyebrow">Provenance</p>
          <h2 className="card__title" id={`prov-${result.draw_id}`}>
            Where this result comes from
          </h2>
        </div>
        <VerificationBadge verification={verification} />
      </div>
      <p className="card__meta">{VERIFICATION_COPY[verification].detail}</p>

      <dl className="facts">
        <div className="facts__row">
          <dt>Established by</dt>
          <dd>{ESTABLISHED_BY_COPY[p.established_by]}</dd>
        </div>
        <div className="facts__row">
          <dt>Established at</dt>
          <dd>
            <time dateTime={p.established_at}>{formatDateTime(p.established_at, result.time_zone)}</time>
          </dd>
        </div>
        <div className="facts__row">
          <dt>Basis</dt>
          <dd>{LEVEL_COPY[p.verification_level]}</dd>
        </div>
        <div className="facts__row">
          <dt>Version</dt>
          <dd className="mono">v{p.version}</dd>
        </div>
        <div className="facts__row">
          <dt>Observations</dt>
          <dd>
            {p.basis_observation_count}
            {unapproved > 0 ? ` (${unapproved} from sources not currently approved, not listed)` : ""}
          </dd>
        </div>
        <div className="facts__row">
          <dt>Payload hash</dt>
          <dd className="hash" title={p.payload_hash}>
            {p.payload_hash.slice(0, 12)}…{p.payload_hash.slice(-6)}
          </dd>
        </div>
      </dl>

      {note ? <p className="note">{note}</p> : null}

      <div style={{ display: "grid", gap: 8 }}>
        <h3 className="field__label">Approved sources</h3>
        {p.sources.length === 0 ? (
          <p className="card__meta">No currently approved source is listed for this version.</p>
        ) : (
          <ul className="source-list">
            {p.sources.map((s) => (
              <li key={s.id} className="source">
                <span className="source__name">{s.name}</span>
                <span className="source__meta">
                  {AUTHORITY_COPY[s.authority]} · {MEDIUM_COPY[s.medium]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
