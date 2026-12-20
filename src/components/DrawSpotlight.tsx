import { toneOf } from "../app/release";
import { useState, type ReactNode } from "react";
import { DrawMoment } from "./DrawMoment";
import { Link } from "react-router";
import type { DrawDefinition, Result } from "../api/types";
import { useDraw } from "../api/queries";
import { isApiError } from "../api/errors";
import { makeDrawId } from "../domain/drawId";
import { displayVerification, headlineTier, toDrawView } from "../domain/drawView";
import { dayOfWeek, formatDrawDate, formatLocalTime, formatTime, todayIn, zonedToUtcIso } from "../domain/time";
import { numberPath } from "../domain/numberHistory";
import { PUBLICATION_WINDOW_MS, previousScheduled } from "../domain/schedule";
import { useNow } from "../hooks/useNow";
import { AmbientNumber } from "./AmbientNumber";
import { Countdown } from "./Countdown";
import { LiveNumber } from "./LiveNumber";
import { DrawStateBadge, VerificationBadge } from "./Badges";
import { DrawStatePanel, InconsistentPanel } from "./DrawStatePanel";
import { ErrorBlock, Skeleton } from "./StatusBlocks";
import { IconChevronRight, IconCrown } from "./icons";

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

/** Today's draw for one definition, plus its latest published result. */
/** Re-poll interval while today's draw is due but not yet published. */
const LIVE_POLL_MS = 30_000;

export function DrawSpotlight({ definition, latest, title, linkToDefinition = true }: { definition: DrawDefinition; latest: Result | undefined; title?: string; linkToDefinition?: boolean }) {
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
      const head = headlineTier(view.result);
      body = (
        <div style={{ display: "grid", gap: 12 }}>
          <div className="badge-row">
            <DrawStateBadge state="published" />
            <VerificationBadge verification={displayVerification(view.result)} />
          </div>
          {head ? (
            <div>
              <p className="spotlight__label"><IconCrown className="crown" aria-hidden="true" />{head.label}</p>
              {head.entries.map((e) => (
                <Link key={e} to={`${numberPath(e)}?from=${encodeURIComponent(drawId)}`} className="number-link" title={`History of ${e}`}>
                  <LiveNumber value={e} testId="headline-number" />
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      );
    } else if (view.kind === "no_result") {
      body = view.state === "pending" ? awaitingBody(scheduledAt, now, definition, live) : <DrawStatePanel state={view.state} />;
    } else {
      body = <InconsistentPanel />;
    }
  }

  const showLatest = latest && latest.draw_id !== drawId;
  const latestHead = latest ? headlineTier(latest) : undefined;

  return (
    <article className="card spotlight" data-tone={toneOf(definition.id)} data-testid={`spotlight-${definition.id}`}>
      <div className="spotlight__top">
        <div>
          {live ? (
            <p className="hud-label hud-label--live">
              <span className="live-dot" aria-hidden="true" /> Live · checking for the result
            </p>
          ) : null}
          <h2 className="spotlight__name">{title ?? definition.name}</h2>
          <p className="spotlight__when">
            {formatDrawDate(today)} · {q.data?.draw.scheduled_at ? formatTime(q.data.draw.scheduled_at, definition.time_zone) : scheduleLine(definition)}
          </p>
        </div>
      </div>
      {body}
      {showLatest && latestHead ? (
        <>
          <div className="spotlight__divider" />
          <Link to={`/draws/${encodeURIComponent(latest.draw_id)}`} className="result-row" style={{ background: "var(--bg-raise)" }}>
            <span className="result-row__when">
              <span className="result-row__date">Latest published</span>
              <span className="result-row__draw">{formatDrawDate(latest.draw_date)}</span>
            </span>
            <span className="result-row__num spotlight__latest-num">
              <AmbientNumber value={latestHead.entries.join(", ")} label={latestHead.label} testId="latest-number" />
            </span>
            <span className="result-row__badges">
              <VerificationBadge verification={displayVerification(latest)} />
            </span>
            <IconChevronRight className="result-row__chev" />
          </Link>
        </>
      ) : null}
      {moment ? <DrawMoment result={moment} onClose={() => setMoment(null)} /> : null}
      <div className="spotlight__actions">
        {q.data && toDrawView(q.data).kind === "published" ? (
          <Link className="btn btn--primary" to={`/draws/${encodeURIComponent(drawId)}`}>
            Full result
          </Link>
        ) : null}
        {linkToDefinition ? (
          <Link className="btn btn--ghost" to={`/results/${definition.id}`}>
            {definition.name.replace(/^Nagaland /, "")} results
          </Link>
        ) : null}
      </div>
    </article>
  );
}
