import { Link } from "react-router";
import { useDefinitions, useLatestResults, useResultsHistory } from "../api/queries";
import { RELEASE_1_DRAWS } from "../app/release";
import { DailyBulletin } from "../components/DailyBulletin";
import { DrawSpotlight } from "../components/DrawSpotlight";
import { Legend } from "../components/Legend";
import { LiveTicker } from "../components/LiveTicker";
import { PageHead } from "../components/PageHead";
import { ResultRow } from "../components/ResultRow";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { formatDrawDate, todayIn } from "../domain/time";

export function DashboardPage() {
  const defs = useDefinitions();
  const latest = useLatestResults();
  const recent = useResultsHistory({}, 6);
  const ticker = useResultsHistory({}, 12);

  const release = RELEASE_1_DRAWS.flatMap((r) => defs.data?.data.find((d) => d.id === r.id) ?? []);
  const tz = release[0]?.time_zone ?? "Asia/Kolkata";

  return (
    <>
      <PageHead
        eyebrow={`Today · ${formatDrawDate(todayIn(tz))}`}
        title="Nagaland Dear results"
        lede="Published results for the 1 PM, 6 PM and 8 PM draws, each with its verification status and the sources it rests on."
      />

      {ticker.data?.pages[0]?.data.length ? <LiveTicker results={ticker.data.pages[0].data} /> : null}

      {release.length > 0 ? <DailyBulletin definitions={release} latest={latest.data?.data ?? []} recent={ticker.data?.pages[0]?.data} /> : null}

      <section className="section" aria-label="Today's draws">
        {defs.isPending ? (
          <div className="grid-draws">
            <LoadingBlock label="Loading today's draws" lines={4} />
            <LoadingBlock label="Loading today's draws" lines={4} />
          </div>
        ) : defs.isError ? (
          <ErrorBlock error={defs.error} onRetry={() => void defs.refetch()} />
        ) : release.length === 0 ? (
          <EmptyBlock title="No draws available">The results service lists no Nagaland Dear draws right now.</EmptyBlock>
        ) : (
          <div className="grid-draws">
            {release.map((d) => (
              <DrawSpotlight key={d.id} definition={d} latest={latest.isError ? undefined : latest.data?.data.find((r) => r.definition_id === d.id)} />
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="recent-title">
        <div className="section__head">
          <h2 className="section__title" id="recent-title">Recently published</h2>
          <Link className="section__link" to="/history">Explore history →</Link>
        </div>
        {recent.isPending ? (
          <LoadingBlock label="Loading recent results" />
        ) : recent.isError ? (
          <ErrorBlock error={recent.error} onRetry={() => void recent.refetch()} />
        ) : recent.data.pages[0]?.data.length ? (
          <ul className="result-list">
            {recent.data.pages[0].data.map((r) => (
              <li key={r.draw_id}>
                <ResultRow result={r} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyBlock title="No published results yet">Results appear here once they pass the publication rules.</EmptyBlock>
        )}
      </section>

      <section className="section" aria-labelledby="legend-title">
        <div className="section__head">
          <h2 className="section__title" id="legend-title">Reading these results</h2>
          <Link className="section__link" to="/about">How results work →</Link>
        </div>
        <Legend />
      </section>
    </>
  );
}
