import { Link } from "react-router";
import type { Result } from "../api/types";
import { toneOf } from "../app/release";
import { displayVerification, headlineTier } from "../domain/drawView";
import { formatDrawDate } from "../domain/time";

function Item({ r }: { r: Result }) {
  const head = headlineTier(r);
  const verified = displayVerification(r) === "verified";
  return (
    <Link className="ticker__item" data-tone={toneOf(r.definition_id)} to={`/draws/${encodeURIComponent(r.draw_id)}`}>
      <span className="ticker__draw">{r.draw_name.replace(/^Nagaland /, "")}</span>
      <span className="ticker__date">{formatDrawDate(r.draw_date, "short")}</span>
      <span className="ticker__num">{head?.entries[0]}</span>
      <span className={`ticker__ver${verified ? " is-verified" : ""}`}>{verified ? "Verified" : "Provisional"}</span>
    </Link>
  );
}

/** A scrolling strip of the latest published results. Pauses on hover and focus; static with reduced motion. */
export function LiveTicker({ results }: { results: Result[] }) {
  if (results.length === 0) return null;
  return (
    <section className="ticker" aria-label="Latest published results" data-testid="ticker">
      <span className="ticker__badge">
        <span className="live-dot" aria-hidden="true" /> Latest
      </span>
      <div className="ticker__viewport">
        <div className="ticker__track" style={{ animationDuration: `${Math.max(24, results.length * 7)}s` }}>
          <div className="ticker__set">
            {results.map((r) => (
              <Item key={r.draw_id} r={r} />
            ))}
          </div>
          <div className="ticker__set" aria-hidden="true" inert>
            {results.map((r) => (
              <Item key={r.draw_id} r={r} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
