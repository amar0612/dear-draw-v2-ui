import { toneOf } from "../app/release";
import { RESULTS_ONLY } from "../app/features";
import { useState, type ReactNode } from "react";
import { DrawMoment } from "./DrawMoment";
import { Link } from "react-router";
import type { DrawDefinition, Result } from "../api/types";
import { useDraw } from "../api/queries";
import { isApiError } from "../api/errors";
import { makeDrawId } from "../domain/drawId";
import { headlineTier, toDrawView } from "../domain/drawView";
import { addDays, dayOfWeek, formatDrawDate, formatLocalTime, formatTime, todayIn, zonedToUtcIso } from "../domain/time";
import { numberPath } from "../domain/numberHistory";
import { PUBLICATION_WINDOW_MS, previousScheduled } from "../domain/schedule";
import { useNow } from "../hooks/useNow";
import { Countdown } from "./Countdown";
import { NumberTiles } from "./home/NumberTiles";
import { DrawStateBadge } from "./Badges";
import { DrawStatePanel, InconsistentPanel } from "./DrawStatePanel";
import { ErrorBlock, Skeleton } from "./StatusBlocks";
import { IconCrown, IconMoon, IconSun, IconSunset } from "./icons";

function awaitingBody(scheduledAt: string | null, now: Date, definition: DrawDefinition, live: boolean, extra?: string) {
  if (scheduledAt && Date.parse(scheduledAt) > now.getTime()) {
    return (
      <div className="awaiting">
        <p className="spotlight__label">Draw in</p>
        <Countdown at={scheduledAt} from={previousScheduled(definition, new Date(Date.parse(scheduledAt) - 1000))?.at ?? null} now={now} timeZone={definition.time_zone} size="sm" />
      </div>
    );
  }
  return <DrawStatePanel state="pending" extra={[extra, live ? "This card updates automatically." : undefined].filter(Boolean).join(" ")} />;
}

function scheduleLine(def: DrawDefinition): string {
  if (!def.schedule) return "No schedule established";
  const days = def.schedule.days_of_week.length === 7 ? "Daily" : `${def.schedule.days_of_week.length} days a week`;
  return `${days} · ${formatLocalTime(def.schedule.local_time)}`;
}

/** Re-poll interval while today's draw is due but not yet published. */
const LIVE_POLL_MS = 30_000;

const TONE_ICON = { sun: IconSun, dusk: IconSunset, night: IconMoon };

/**
 * One draw as a ticket: its newest published number on the printed face, and
 * today's draw (countdown, state or badge) on the stub.
 */
export function DrawSpotlight({ definition, latest }: { definition: DrawDefinition; latest: Result | undefined }) {
  const now = useNow(1000);
  const today = todayIn(definition.time_zone, now);
  const scheduledToday = !!definition.schedule && definition.schedule.days_of_week.includes(dayOfWeek(today));
  const drawId = makeDrawId(definition.id, today);
  const scheduledAt = scheduledToday && definition.schedule ? zonedToUtcIso(today, definition.schedule.local_time, definition.time_zone) : null;
  const sinceDraw = scheduledAt ? now.getTime() - Date.parse(scheduledAt) : -1;
  const inWindow = sinceDraw >= 0 && sinceDraw <= PUBLICATION_WINDOW_MS;
  const q = useDraw(scheduledToday ? drawId : null, inWindow ? LIVE_POLL_MS : false);
  const notRecorded = q.isError && isApiError(q.error) && q.error.kind === "not_found";
  const awaiting = notRecorded || q.data?.draw.state === "pending";
  const live = inWindow && awaiting;

  // Open the draw moment when this card sees the draw go from awaiting to published.
  const view = q.data ? toDrawView(q.data) : null;
  const publishedResult = view?.kind === "published" ? view.result : null;
  const phase = awaiting ? "awaiting" : publishedResult ? "published" : "other";
  const [lastPhase, setLastPhase] = useState(phase);
  const [moment, setMoment] = useState<Result | null>(null);
  if (phase !== lastPhase) {
    setLastPhase(phase);
    if (lastPhase === "awaiting" && publishedResult) setMoment(publishedResult);
  }

  let body: ReactNode;
  if (!scheduledToday) {
    body = <p className="card__meta">No draw is scheduled today.</p>;
  } else if (q.isPending) {
    body = (
      <div style={{ display: "grid", gap: 10 }} aria-busy="true">
        <Skeleton width="30%" height={12} />
        <Skeleton width="75%" height={48} />
      </div>
    );
  } else if (q.isError) {
    body = notRecorded
      ? awaitingBody(scheduledAt, now, definition, live, "Today's draw has not been recorded yet.")
      : <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />;
  } else {
    const view = toDrawView(q.data);
    if (view.kind === "published") {
      body = (
        <div className="badge-row">
          <DrawStateBadge state="published" />
        </div>
      );
    } else if (view.kind === "no_result") {
      body = view.state === "pending" ? awaitingBody(scheduledAt, now, definition, live) : <DrawStatePanel state={view.state} />;
    } else {
      body = <InconsistentPanel />;
    }
  }

  // The face carries today's result once it is published, and the last one until then.
  const shown = publishedResult ?? (latest && latest.draw_id !== drawId ? latest : undefined);
  const head = shown ? headlineTier(shown) : undefined;
  const tone = toneOf(definition.id);
  const Icon = TONE_ICON[tone ?? "sun"];
  const when = !shown ? "" : shown.draw_date === today ? "Today" : shown.draw_date === addDays(today, -1) ? "Yesterday" : formatDrawDate(shown.draw_date);

  return (
    <article className="tk" data-tone={tone} data-testid={`spotlight-${definition.id}`}>
      <div className="tk__face">
        <Icon className="tk__art" aria-hidden="true" />
        <h3>{definition.name}</h3>
        {shown && head ? (
          <>
            <p className="tk__when">
              <IconCrown aria-hidden="true" /> {head.label} · {when}
            </p>
            {head.entries.map((e) => (
              <Link key={e} to={RESULTS_ONLY ? `/draws/${encodeURIComponent(shown.draw_id)}` : `${numberPath(e)}?from=${encodeURIComponent(shown.draw_id)}`} className="tk__number" title={RESULTS_ONLY ? "Full result" : `History of ${e}`}>
                <NumberTiles value={e} label={head.label} testId={publishedResult ? "headline-number" : "latest-number"} />
              </Link>
            ))}
          </>
        ) : <p className="tk__when">No published result yet</p>}
      </div>
      <div className="tk__stub">
        {live ? (
          <p className="hud-label hud-label--live">
            <span className="live-dot" aria-hidden="true" /> Live · checking for the result
          </p>
        ) : null}
        <p className="tk__today">
          Today · {q.data?.draw.scheduled_at ? formatTime(q.data.draw.scheduled_at, definition.time_zone) : scheduleLine(definition)}
        </p>
        {body}
        <div className="tk__actions">
          {shown ? <Link className="btn btn--primary" to={`/draws/${encodeURIComponent(shown.draw_id)}`}>Full result</Link> : null}
          <Link className="btn btn--ghost" to={`/results/${definition.id}`} aria-label={`${definition.name} results by day`}>By day</Link>
        </div>
      </div>
      {moment ? <DrawMoment result={moment} onClose={() => setMoment(null)} /> : null}
    </article>
  );
}
