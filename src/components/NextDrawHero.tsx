import { Link } from "react-router";
import type { DrawDefinition } from "../api/types";
import { previousScheduled, soonest } from "../domain/schedule";
import { formatDrawDate, formatTime } from "../domain/time";
import { useNow } from "../hooks/useNow";
import { Countdown } from "./Countdown";
import { toneOf } from "../app/release";

/** Dashboard hero: live countdown to the next scheduled draw. */
export function NextDrawHero({ definitions }: { definitions: DrawDefinition[] }) {
  const now = useNow(1000);
  const next = soonest(definitions, now);
  if (!next) return null;
  const prevAcross = definitions.map((d) => previousScheduled(d, now)?.at).filter((x): x is string => !!x).sort().pop() ?? null;
  const tz = next.definition.time_zone;
  return (
    <section className="hero hud" data-tone={toneOf(next.definition.id)} aria-labelledby="next-draw-title">
      <div className="hero__text">
        <p className="hud-label">
          <span className="live-dot" aria-hidden="true" /> Next draw
        </p>
        <h2 className="hero__title" id="next-draw-title">{next.definition.name}</h2>
        <p className="hero__meta">
          {formatDrawDate(next.date)} · {formatTime(next.at, tz)}
        </p>
        <p className="hero__note">The result appears here automatically once it is published and passes the publication rules.</p>
        <Link className="btn btn--primary" to={`/results/${next.definition.id}`}>Open {next.definition.name.replace(/^Nagaland /, "")}</Link>
      </div>
      <Countdown at={next.at} from={prevAcross} now={now} timeZone={tz} />
    </section>
  );
}
