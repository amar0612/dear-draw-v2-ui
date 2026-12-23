import { Link } from "react-router";
import type { Result } from "../api/types";
import { toneOf } from "../app/release";
import { headlineTier } from "../domain/drawView";
import { useResultText } from "../i18n/format";

function Item({ r }: { r: Result }) {
  const { date } = useResultText();
  const head = headlineTier(r);
  return (
    <Link className="ticker__item" data-tone={toneOf(r.definition_id)} to={`/draws/${encodeURIComponent(r.draw_id)}`}>
      <span className="ticker__draw">{r.draw_name.replace(/^Nagaland /, "")}</span>
      <span className="ticker__date">{date(r.draw_date, "short")}</span>
      <span className="ticker__num">{head?.entries[0]}</span>
    </Link>
  );
}

/** A scrolling strip of the latest published results. Pauses on hover and focus; static with reduced motion. */
export function LiveTicker({ results }: { results: Result[] }) {
  const { t } = useResultText();
  if (results.length === 0) return null;
  return (
    <section className="ticker" aria-label={t("r.tickerLabel")} data-testid="ticker">
      <span className="ticker__badge">
        <span className="live-dot" aria-hidden="true" /> {t("r.latest")}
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
