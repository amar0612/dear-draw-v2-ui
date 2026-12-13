import type { ReactNode } from "react";
import { Link } from "react-router";
import type { DrawDefinition, Result } from "../api/types";
import { useDraw } from "../api/queries";
import { isApiError } from "../api/errors";
import { makeDrawId } from "../domain/drawId";
import { displayVerification, headlineTier, toDrawView } from "../domain/drawView";
import { dayOfWeek, formatDrawDate, formatLocalTime, formatTime, todayIn } from "../domain/time";
import { DrawStateBadge, VerificationBadge } from "./Badges";
import { DrawStatePanel, InconsistentPanel } from "./DrawStatePanel";
import { ErrorBlock, Skeleton } from "./StatusBlocks";
import { IconChevronRight } from "./icons";

function scheduleLine(def: DrawDefinition): string {
  if (!def.schedule) return "No schedule established";
  const days = def.schedule.days_of_week.length === 7 ? "Daily" : `${def.schedule.days_of_week.length} days a week`;
  return `${days} · ${formatLocalTime(def.schedule.local_time)}`;
}

/** Today's draw for one definition, plus its latest published result. */
export function DrawSpotlight({ definition, latest, now = new Date(), title, linkToDefinition = true }: { definition: DrawDefinition; latest: Result | undefined; now?: Date; title?: string; linkToDefinition?: boolean }) {
  const today = todayIn(definition.time_zone, now);
  const scheduledToday = !!definition.schedule && definition.schedule.days_of_week.includes(dayOfWeek(today));
  const drawId = makeDrawId(definition.id, today);
  const q = useDraw(scheduledToday ? drawId : null);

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
    body = isApiError(q.error) && q.error.kind === "not_found"
      ? <DrawStatePanel state="pending" extra="Today's draw has not been recorded yet." />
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
              <p className="spotlight__label">{head.label}</p>
              <span className="headline-number" data-testid="headline-number">{head.entries.join(", ")}</span>
            </div>
          ) : null}
        </div>
      );
    } else if (view.kind === "no_result") {
      body = <DrawStatePanel state={view.state} />;
    } else {
      body = <InconsistentPanel />;
    }
  }

  const showLatest = latest && latest.draw_id !== drawId;
  const latestHead = latest ? headlineTier(latest) : undefined;

  return (
    <article className="card spotlight" data-testid={`spotlight-${definition.id}`}>
      <div className="spotlight__top">
        <div>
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
            <span className="result-row__num" style={{ fontSize: "var(--fs-lg)" }}>
              <span className="visually-hidden">{latestHead.label}: </span>
              {latestHead.entries.join(", ")}
            </span>
            <span className="result-row__badges">
              <VerificationBadge verification={displayVerification(latest)} />
            </span>
            <IconChevronRight className="result-row__chev" />
          </Link>
        </>
      ) : null}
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
