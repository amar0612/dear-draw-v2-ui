import { Link, useParams } from "react-router";
import { useDefinitions, useLatestResults, useResultsHistory } from "../api/queries";
import { DrawSpotlight } from "../components/DrawSpotlight";
import { PageHead } from "../components/PageHead";
import { PublishedResult } from "../components/PublishedResult";
import { ResultRow } from "../components/ResultRow";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { formatLocalTime } from "../domain/time";
import { NotFoundPage } from "./NotFoundPage";

export function DefinitionPage() {
  const { definitionId = "" } = useParams();
  const defs = useDefinitions();
  const definition = defs.data?.data.find((d) => d.id === definitionId);
  const latest = useLatestResults(definition ? definitionId : undefined);
  const recent = useResultsHistory({ definition: definitionId }, 11, !!definition);

  if (defs.isPending) return <LoadingBlock label="Loading draw" lines={5} />;
  if (defs.isError) return <ErrorBlock error={defs.error} onRetry={() => void defs.refetch()} />;
  if (!definition) return <NotFoundPage title="Unknown draw" text="There is no draw with that name." />;

  const latestResult = latest.data?.data[0];
  const schedule = definition.schedule
    ? `${definition.schedule.days_of_week.length === 7 ? "Daily" : `${definition.schedule.days_of_week.length} days a week`} at ${formatLocalTime(definition.schedule.local_time)} (${definition.time_zone})`
    : "No schedule established";
  const history = recent.data?.pages[0]?.data.filter((r) => r.draw_id !== latestResult?.draw_id).slice(0, 10) ?? [];

  return (
    <>
      <PageHead
        eyebrow={`${definition.state.name} · ${definition.lottery}`}
        title={definition.name}
        lede={schedule}
        aside={definition.status === "paused" ? <span className="badge badge--muted">Paused</span> : undefined}
      />

      {definition.status === "active" ? <DrawSpotlight definition={definition} latest={undefined} title="Today's draw" linkToDefinition={false} /> : null}

      <section className="section" aria-label="Latest published result">
        {latest.isPending ? (
          <LoadingBlock label="Loading latest result" lines={6} />
        ) : latest.isError ? (
          <ErrorBlock error={latest.error} onRetry={() => void latest.refetch()} />
        ) : latestResult ? (
          <PublishedResult result={latestResult} heading="Latest published result" />
        ) : (
          <EmptyBlock title="No published result yet">This draw has no result that passes the publication rules.</EmptyBlock>
        )}
      </section>

      <section className="section" aria-labelledby="def-recent">
        <div className="section__head">
          <h2 className="section__title" id="def-recent">Earlier results</h2>
          <Link className="section__link" to={`/history?definition=${encodeURIComponent(definition.id)}`}>Full history →</Link>
        </div>
        {recent.isPending ? (
          <LoadingBlock label="Loading earlier results" />
        ) : recent.isError ? (
          <ErrorBlock error={recent.error} onRetry={() => void recent.refetch()} />
        ) : history.length ? (
          <ul className="result-list">
            {history.map((r) => (
              <li key={r.draw_id}>
                <ResultRow result={r} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyBlock title="No earlier results" />
        )}
      </section>
    </>
  );
}
