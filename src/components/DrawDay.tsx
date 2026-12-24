import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { isApiError } from "../api/errors";
import { useDraw } from "../api/queries";
import type { DrawDefinition, Result } from "../api/types";
import { toneOf } from "../app/release";
import { makeDrawId } from "../domain/drawId";
import { headlineTier, toDrawView } from "../domain/drawView";
import { addDays, isCalendarDate, todayIn } from "../domain/time";
import { useResultText } from "../i18n/format";
import { useNow } from "../hooks/useNow";
import { AdSlot } from "./AdSlot";
import { DrawStateBadge } from "./Badges";
import { DrawMoment } from "./DrawMoment";
import { DrawStatePanel, InconsistentPanel } from "./DrawStatePanel";
import { NumberTiles } from "./home/NumberTiles";
import { PublishedResult } from "./PublishedResult";
import { DayRail } from "./stage/DayRail";
import { DrawStage } from "./stage/DrawStage";
import { ErrorBlock, LoadingBlock } from "./StatusBlocks";
import { IconCalendar, IconChevronLeft, IconChevronRight, IconCrown, IconPlay } from "./icons";

/**
 * Previous / date / next bar. The date in the middle opens the device's date
 * picker, so an old date is one tap away. Dates after today are not offered.
 */
export function DateBar({ date, today, hrefFor }: { date: string; today: string; hrefFor: (date: string) => string }) {
  const { t, date: say } = useResultText();
  const navigate = useNavigate();
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const label = date === today ? t("r.today") : date === addDays(today, -1) ? t("r.yesterday") : say(date, "short");
  return (
    <nav className="datebar" aria-label={t("r.chooseDate")}>
      <Link className="btn btn--ghost datebar__step" to={hrefFor(prev)} aria-label={t("r.prevDay", { date: say(prev) })}>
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
          aria-label={t("r.pickDate")}
          onChange={(e) => {
            const v = e.target.value;
            if (isCalendarDate(v) && v <= today) navigate(hrefFor(v));
          }}
        />
      </label>
      {next <= today ? (
        <Link className="btn btn--ghost datebar__step" to={hrefFor(next)} aria-label={t("r.nextDay", { date: say(next) })}>
          <IconChevronRight />
        </Link>
      ) : (
        <span className="datebar__step datebar__step--off" aria-hidden="true" />
      )}
    </nav>
  );
}

/** One draw on one date: its scene with the headline number, the days around it, then the full sheet. */
export function DrawDay({
  definitionId,
  definition,
  date,
  hrefFor,
  eyebrow,
  next
}: {
  definitionId: string;
  definition?: DrawDefinition;
  date: string;
  hrefFor: (date: string) => string;
  eyebrow?: string;
  /** Countdown to today's draw, shown inside the scene. */
  next?: ReactNode;
}) {
  const { t, tier, date: say, time } = useResultText();
  const [moment, setMoment] = useState<Result | null>(null);
  const navigate = useNavigate();
  const now = useNow(15_000);
  const tz = definition?.time_zone ?? "Asia/Kolkata";
  const today = todayIn(tz, now);
  const drawId = makeDrawId(definitionId, date);
  // Poll today's draw while it is due but unpublished; useDraw stops once it is no longer pending.
  const q = useDraw(drawId, date === today ? 30_000 : false);

  let content;
  let published: Result | null = null;
  if (q.isPending) content = <LoadingBlock label={t("r.loadingDraw")} lines={6} />;
  else if (q.isError)
    content = isApiError(q.error) && q.error.kind === "not_found"
      ? <ErrorBlock error={q.error} notFoundTitle={t("r.noRecord")} notFoundText={t("r.noRecordText")} />
      : <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />;
  else {
    const view = toDrawView(q.data);
    if (view.kind === "published") published = view.result;
    content =
      view.kind === "published" ? <PublishedResult result={view.result} heading={t("r.fullResult")} />
      : view.kind === "no_result" ? <DrawStatePanel state={view.state} />
      : <InconsistentPanel />;
  }

  const scheduledAt = q.data?.draw.scheduled_at;
  const head = published ? headlineTier(published) : undefined;
  const tone = toneOf(definitionId) ?? "night";
  return (
    <div className="draw-day" data-tone={tone}>
      <DrawStage
        tone={tone}
        onSwipe={(by) => {
          const to = addDays(date, by);
          if (to <= today) navigate(hrefFor(to));
        }}
      >
        <div className="stage__head">
          <p className="stage__name">{eyebrow ?? definition?.name ?? definitionId}</p>
          <h1>{say(date)}</h1>
          <p className="stage__when">
            {scheduledAt ? <span>{time(scheduledAt, tz)}</span> : null}
            {q.data ? <DrawStateBadge state={q.data.draw.state} /> : null}
          </p>
        </div>
        <div className="stage__sky" />
        {published && head ? (
          <div className="stage__ticket">
            <p>
              <IconCrown aria-hidden="true" /> {tier(head.label)}
            </p>
            {head.entries.map((e) => <NumberTiles key={e} value={e} label={tier(head.label)} testId="stage-number" />)}
            <button type="button" className="stage__play" onClick={() => setMoment(published)}>
              <IconPlay /> {t("r.play")}
            </button>
          </div>
        ) : null}
        {next}
      </DrawStage>
      <DateBar date={date} today={today} hrefFor={hrefFor} />
      <DayRail definitionId={definitionId} date={date} today={today} hrefFor={hrefFor} />
      {content}
      {published ? <AdSlot /> : null}
      {moment ? <DrawMoment result={moment} onClose={() => setMoment(null)} /> : null}
    </div>
  );
}
