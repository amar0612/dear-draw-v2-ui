import { Link } from "react-router";
import type { EntryHit } from "../domain/numberHistory";
import { formatDrawDate } from "../domain/time";

/**
 * One-series dot strip: each appearance placed on the scanned date range.
 * Dots are links with a hover/focus tooltip; the list below is the table view.
 */
export function HitTimeline({ hits, from, to }: { hits: EntryHit[]; from: string; to: string }) {
  const t0 = Date.parse(from);
  const span = Math.max(1, Date.parse(to) - t0);
  return (
    <figure className="timeline" aria-label={`Appearances between ${formatDrawDate(from)} and ${formatDrawDate(to)}`}>
      <div className="timeline__track">
        {hits.map((h, i) => {
          const x = ((Date.parse(h.result.draw_date) - t0) / span) * 100;
          const tip = `${formatDrawDate(h.result.draw_date)} · ${h.result.draw_name} · ${h.tierLabel}`;
          return (
            <Link
              key={`${h.result.draw_id}-${h.tierId}-${i}`}
              to={`/draws/${encodeURIComponent(h.result.draw_id)}`}
              className="timeline__dot"
              style={{ left: `${x}%` }}
              aria-label={tip}
              data-tip={tip}
            />
          );
        })}
      </div>
      <figcaption className="timeline__axis">
        <span>{formatDrawDate(from, "short")}</span>
        <span>{formatDrawDate(to, "short")}</span>
      </figcaption>
    </figure>
  );
}
