import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { isApiError } from "../api/errors";
import { useDraw } from "../api/queries";
import type { DrawDefinition, Result } from "../api/types";
import { makeDrawId } from "../domain/drawId";
import { toDrawView } from "../domain/drawView";
import { addDays, formatDrawDate, formatTime, isCalendarDate, todayIn } from "../domain/time";
import { useNow } from "../hooks/useNow";
import { DrawStateBadge } from "./Badges";
import { DrawMoment } from "./DrawMoment";
import { DrawStatePanel, InconsistentPanel } from "./DrawStatePanel";
import { PageHead } from "./PageHead";
import { PublishedResult } from "./PublishedResult";
import { ErrorBlock, LoadingBlock } from "./StatusBlocks";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconPlay } from "./icons";

/**
 * Previous / date / next bar. The date in the middle opens the device's date
 * picker, so an old date is one tap away. Dates after today are not offered.
 */
export function DateBar({ date, today, hrefFor }: { date: string; today: string; hrefFor: (date: string) => string }) {
  const navigate = useNavigate();
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const label = date === today ? "Today" : date === addDays(today, -1) ? "Yesterday" : formatDrawDate(date, "short");
  return (
    <nav className="datebar" aria-label="Choose a date">
      <Link className="btn btn--ghost datebar__step" to={hrefFor(prev)} aria-label={`Previous day, ${formatDrawDate(prev)}`}>
        <IconChevronLeft />
      </Link>
      <label className="datebar__pick">
        <IconCalendar aria-hidden="true" />
        <span className="datebar__label">{label}</span>
        <input
          className="datebar__input"
          type="date"
          max={today}
          value={date}
          aria-label="Pick a date"
          onChange={(e) => {
            const v = e.target.value;
            if (isCalendarDate(v) && v <= today) navigate(hrefFor(v));
          }}
        />
      </label>
      {next <= today ? (
        <Link className="btn btn--ghost datebar__step" to={hrefFor(next)} aria-label={`Next day, ${formatDrawDate(next)}`}>
          <IconChevronRight />
        </Link>
      ) : (
        <span className="datebar__step datebar__step--off" aria-hidden="true" />
      )}
    </nav>
  );
}

/** The full result sheet of one draw on one date, with the date bar above it. */
export function DrawDay({
  definitionId,
  definition,
  date,
  hrefFor,
  eyebrow
}: {
  definitionId: string;
  definition?: DrawDefinition;
  date: string;
  hrefFor: (date: string) => string;
  eyebrow?: string;
}) {
  const [moment, setMoment] = useState<Result | null>(null);
  const now = useNow(15_000);
  const tz = definition?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, now);
  const drawId = makeDrawId(definitionId, date);
  // Poll today's draw while it is due but unpublished; useDraw stops once it is no longer pending.
  const q = useDraw(drawId, date === today ? 30_000 : false);

  let content;
  if (q.isPending) content = <LoadingBlock label="Loading draw" lines={6} />;
  else if (q.isError)
    content = isApiError(q.error) && q.error.kind === "not_found"
      ? <ErrorBlock error={q.error} notFoundTitle="No record for this draw" notFoundText="There is no draw on record for this date. It may be in the future or before records begin." />
      : <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />;
  else {
    const view = toDrawView(q.data);
    content =
      view.kind === "published" ? (
        <>
          <button type="button" className="btn btn--replay" onClick={() => setMoment(view.result)}>
            <IconPlay /> Play draw moment
          </button>
          <PublishedResult result={view.result} heading="Result" />
        </>
      )
      : view.kind === "no_result" ? <DrawStatePanel state={view.state} />
      : <InconsistentPanel />;
  }

  const scheduledAt = q.data?.draw.scheduled_at;
  return (
    <>
      <PageHead
        eyebrow={eyebrow ?? definition?.name ?? definitionId}
        title={formatDrawDate(date)}
        lede={scheduledAt ? `Scheduled ${formatTime(scheduledAt, tz)}` : undefined}
        aside={q.data ? <DrawStateBadge state={q.data.draw.state} /> : undefined}
      />
      <DateBar date={date} today={today} hrefFor={hrefFor} />
      {content}
      {moment ? <DrawMoment result={moment} onClose={() => setMoment(null)} /> : null}
    </>
  );
}
