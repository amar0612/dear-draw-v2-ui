import { Link } from "react-router";
import { shortDraw } from "../../domain/insights";
import type { EntryHit } from "../../domain/numberHistory";
import { formatDrawDate } from "../../domain/time";
import "./insights.css";

/** Where a number appeared: one line per draw, one dot per appearance, placed by date. */
export function Track({ hits, draws, from, to }: { hits: EntryHit[]; draws: Array<{ id: string; name: string }>; from: string; to: string }) {
  const t0 = Date.parse(from);
  const span = Math.max(1, Date.parse(to) - t0);
  return (
    <figure className="track" aria-label={`Appearances between ${formatDrawDate(from)} and ${formatDrawDate(to)}`}>
      {draws.map((d) => (
        <div key={d.id} className="track__row">
          <span>{shortDraw(d.name)}</span>
          <div>
            {hits.filter((h) => h.result.definition_id === d.id).map((h, i) => {
              const x = ((Date.parse(h.result.draw_date) - t0) / span) * 100;
              const tip = `${formatDrawDate(h.result.draw_date)} · ${h.tierLabel}`;
              return <Link key={`${h.result.draw_id}-${h.tierId}-${i}`} to={`/draws/${encodeURIComponent(h.result.draw_id)}`} className={`track__dot${x > 50 ? " is-right" : ""}`} style={{ left: `${x}%` }} aria-label={`${d.name}, ${tip}`} data-tip={tip} />;
            })}
          </div>
        </div>
      ))}
      <figcaption><span>{formatDrawDate(from, "short")}</span><span>{formatDrawDate(to, "short")}</span></figcaption>
    </figure>
  );
}
