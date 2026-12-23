import { useParams, useSearchParams } from "react-router";
import { useDefinitions } from "../api/queries";
import { Countdown } from "../components/Countdown";
import { DrawDay } from "../components/DrawDay";
import { ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { isCalendarDate, todayIn } from "../domain/time";
import { defaultDrawDate, nextScheduled } from "../domain/schedule";
import { useResultText } from "../i18n/format";
import { useNow } from "../hooks/useNow";
import { NotFoundPage } from "./NotFoundPage";

/** A draw tab (1 PM, 6 PM, 8 PM): the full result for one day, stepping by date. */
export function DefinitionPage() {
  const { definitionId = "" } = useParams();
  const { t, time } = useResultText();
  const [sp] = useSearchParams();
  const defs = useDefinitions();
  const now = useNow(1_000);

  if (defs.isPending) return <LoadingBlock label={t("r.loadingDraw")} lines={5} />;
  if (defs.isError) return <ErrorBlock error={defs.error} onRetry={() => void defs.refetch()} />;
  const definition = defs.data.data.find((d) => d.id === definitionId);
  if (!definition) return <NotFoundPage title={t("r.unknownDraw")} text={t("r.unknownDrawText")} />;

  const today = todayIn(definition.time_zone, now);
  const asked = sp.get("date");
  const date = asked && isCalendarDate(asked) && asked <= today ? asked : defaultDrawDate(definition, now);
  const upcoming = nextScheduled(definition, now);
  const showCountdown = upcoming && upcoming.date === today && date !== today;

  return (
      <DrawDay
        key={`${definitionId}:${date}`}
        definitionId={definitionId}
        definition={definition}
        date={date}
        eyebrow={definition.status === "paused" ? t("r.paused", { draw: definition.name }) : definition.name}
        hrefFor={(d) => `/results/${encodeURIComponent(definitionId)}?date=${d}`}
        next={showCountdown ? (
          <section className="stage__next" aria-label={t("r.todaysDraw")}>
            <p>{t("r.todaysDraw")} <span>{time(upcoming.at, definition.time_zone)}</span></p>
            <Countdown at={upcoming.at} now={now} timeZone={definition.time_zone} size="sm" />
          </section>
        ) : undefined}
      />
  );
}
