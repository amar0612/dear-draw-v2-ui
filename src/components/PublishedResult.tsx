import type { Result } from "../api/types";
import { displayVerification } from "../domain/drawView";
import { formatDrawDate, formatTime } from "../domain/time";
import { DrawStateBadge, VerificationBadge } from "./Badges";
import { ProvenancePanel } from "./ProvenancePanel";
import { ResultBoard } from "./ResultBoard";

/** Full published result: tiers on the left, provenance alongside. */
export function PublishedResult({ result, heading }: { result: Result; heading?: string }) {
  return (
    <div className="split">
      <section className="card" aria-label={heading ?? `${result.draw_name} result`}>
        <div className="card__head">
          <div>
            <h2 className="card__title">{heading ?? result.draw_name}</h2>
            <p className="card__meta">
              {formatDrawDate(result.draw_date)}
              {result.scheduled_at ? ` · ${formatTime(result.scheduled_at, result.time_zone)}` : ""}
            </p>
          </div>
          <div className="badge-row">
            <DrawStateBadge state="published" />
            <VerificationBadge verification={displayVerification(result)} />
          </div>
        </div>
        <ResultBoard result={result} />
      </section>
      <ProvenancePanel result={result} />
    </div>
  );
}
