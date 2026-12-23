import type { Result } from "../api/types";
import { formatDrawDate } from "../domain/time";
import { ProvenancePanel } from "./ProvenancePanel";
import { ResultBoard } from "./ResultBoard";

/** Full published result: the prize sheet, with provenance alongside. */
export function PublishedResult({ result, heading }: { result: Result; heading?: string }) {
  return (
    <div className="split">
      <section className="sheet" aria-label={heading ?? `${result.draw_name} result`}>
        <header className="sheet__head">
          <h2>{heading ?? result.draw_name}</h2>
          <p>
            {result.draw_name} · {formatDrawDate(result.draw_date)}
          </p>
        </header>
        <ResultBoard result={result} />
      </section>
      <ProvenancePanel result={result} />
    </div>
  );
}
