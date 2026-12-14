import { useState } from "react";
import { Link, useParams } from "react-router";
import type { Result } from "../api/types";
import { DrawMoment } from "../components/DrawMoment";
import { IconPlay } from "../components/icons";
import { ApiError, isApiError } from "../api/errors";
import { useDefinitions, useDraw } from "../api/queries";
import { DrawStateBadge } from "../components/Badges";
import { DrawStatePanel, InconsistentPanel } from "../components/DrawStatePanel";
import { PageHead } from "../components/PageHead";
import { PublishedResult } from "../components/PublishedResult";
import { ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { IconChevronLeft, IconChevronRight } from "../components/icons";
import { makeDrawId, parseDrawId } from "../domain/drawId";
import { toDrawView } from "../domain/drawView";
import { addDays, formatDrawDate, formatTime, todayIn } from "../domain/time";
import { useNow } from "../hooks/useNow";

export function DrawPage() {
  const { drawId = "" } = useParams();
  const parsed = parseDrawId(drawId);
  const defs = useDefinitions();
  const [moment, setMoment] = useState<Result | null>(null);
  const now = useNow(15_000);
  const tzGuess = defs.data?.data.find((d) => d.id === parsed?.definitionId)?.time_zone ?? "Asia/Kolkata";
  // Poll a draw of today that is due but unpublished, so the page updates by itself.
  const isToday = !!parsed && parsed.date === todayIn(tzGuess, now);
  // useDraw stops polling as soon as the draw is no longer pending.
  const q = useDraw(parsed ? drawId : null, isToday ? 30_000 : false);

  if (!parsed) {
    return <ErrorBlock error={new ApiError("invalid_parameter", null, null, "malformed draw id")} />;
  }
  const definition = defs.data?.data.find((d) => d.id === parsed.definitionId);
  const tz = definition?.time_zone ?? "Asia/Kolkata";
  const prev = makeDrawId(parsed.definitionId, addDays(parsed.date, -1));
  const next = makeDrawId(parsed.definitionId, addDays(parsed.date, 1));
  const isFutureNext = addDays(parsed.date, 1) > todayIn(tz);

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
        eyebrow={definition?.name ?? parsed.definitionId}
        title={formatDrawDate(parsed.date)}
        lede={scheduledAt ? `Scheduled ${formatTime(scheduledAt, tz)}` : undefined}
        aside={q.data ? <DrawStateBadge state={q.data.draw.state} /> : undefined}
      />
      {content}
      {moment ? <DrawMoment result={moment} onClose={() => setMoment(null)} /> : null}
      <nav className="pager" aria-label="Adjacent draws">
        <Link className="btn btn--ghost" to={`/draws/${encodeURIComponent(prev)}`}>
          <IconChevronLeft /> {formatDrawDate(addDays(parsed.date, -1), "short")}
        </Link>
        {!isFutureNext ? (
          <Link className="btn btn--ghost" to={`/draws/${encodeURIComponent(next)}`}>
            {formatDrawDate(addDays(parsed.date, 1), "short")} <IconChevronRight />
          </Link>
        ) : null}
      </nav>
    </>
  );
}
