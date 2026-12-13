import { Link } from "react-router";
import type { Result } from "../api/types";
import { displayVerification, headlineTier } from "../domain/drawView";
import { formatDrawDate } from "../domain/time";
import { VerificationBadge } from "./Badges";
import { IconChevronRight } from "./icons";
import { toneOf } from "../app/release";

/** One published result in a list. Items in result lists are published by definition. */
export function ResultRow({ result, showDate = true }: { result: Result; showDate?: boolean }) {
  const head = headlineTier(result);
  return (
    <Link to={`/draws/${encodeURIComponent(result.draw_id)}`} className="result-row" data-tone={toneOf(result.definition_id)} data-testid="result-row">
      <span className="result-row__when">
        <span className="result-row__date">{showDate ? formatDrawDate(result.draw_date) : result.draw_name}</span>
        <span className="result-row__draw">
          {showDate ? result.draw_name : head?.label}
          {result.provenance.version > 1 ? ` · v${result.provenance.version}` : ""}
        </span>
      </span>
      <span className="result-row__num">
        {head ? (
          <>
            <span className="visually-hidden">{head.label}: </span>
            {head.entries.join(", ")}
          </>
        ) : null}
      </span>
      <span className="result-row__badges">
        <VerificationBadge verification={displayVerification(result)} />
      </span>
      <IconChevronRight className="result-row__chev" />
    </Link>
  );
}
