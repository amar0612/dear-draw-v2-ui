import { useParams, useSearchParams } from "react-router";
import { useDefinitions } from "../api/queries";
import { Countdown } from "../components/Countdown";
import { DrawDay } from "../components/DrawDay";
import { ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { formatTime, isCalendarDate, todayIn } from "../domain/time";
import { defaultDrawDate, nextScheduled } from "../domain/schedule";
import { useNow } from "../hooks/useNow";
import { NotFoundPage } from "./NotFoundPage";

/** A draw tab (1 PM, 6 PM, 8 PM): the full result for one day, stepping by date. */
export function DefinitionPage() {
  const { definitionId = "" } = useParams();
  const [sp] = useSearchParams();
  const defs = useDefinitions();
  const now = useNow(1_000);

  if (defs.isPending) return <LoadingBlock label="Loading draw" lines={5} />;
  if (defs.isError) return <ErrorBlock error={defs.error} onRetry={() => void defs.refetch()} />;
  const definition = defs.data.data.find((d) => d.id === definitionId);
  if (!definition) return <NotFoundPage title="Unknown draw" text="There is no draw with that name." />;

  const today = todayIn(definition.time_zone, now);
  const asked = sp.get("date");
  const date = asked && isCalendarDate(asked) && asked <= today ? asked : defaultDrawDate(definition, now);
  const upcoming = nextScheduled(definition, now);
  const showCountdown = upcoming && upcoming.date === today && date !== today;

  return (
    <>
      {showCountdown ? (
        <section className="card card--flat next-draw" aria-label="Today's draw">
          <p className="next-draw__title">
            Today's draw at {formatTime(upcoming.at, definition.time_zone)}
          </p>
          <Countdown at={upcoming.at} now={now} timeZone={definition.time_zone} size="sm" />
        </section>
      ) : null}
      <DrawDay
        key={`${definitionId}:${date}`}
        definitionId={definitionId}
        definition={definition}
        date={date}
        eyebrow={definition.status === "paused" ? `${definition.name} · Paused` : definition.name}
        hrefFor={(d) => `/results/${encodeURIComponent(definitionId)}?date=${d}`}
      />
    </>
  );
}
