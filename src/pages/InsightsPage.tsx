import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useDefinitions, useResultsHistory, type HistoryFilters } from "../api/queries";
import { IndependenceNote } from "../components/IndependenceNote";
import { NumberSearch } from "../components/NumberSearch";
import { DigitChart } from "../components/insights/DigitChart";
import { Observatory } from "../components/insights/Observatory";
import { Track } from "../components/insights/Track";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { consecutiveRepeats, entryStats, isFiveDigit, isFourDigit, lastDigitCounts, longestStreaks, shortDraw, topEntries } from "../domain/insights";
import { findEntryHits, numberPath } from "../domain/numberHistory";
import { addDays, formatDrawDate, todayIn } from "../domain/time";
import { useNow } from "../hooks/useNow";

const PAGE = 100;
/** Upper bound of the automatic walk: 2,000 published results. */
const MAX_PAGES = 20;
const RANGES = [
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "all", label: "All", days: null }
] as const;

export function InsightsPage() {
  const [sp, setSp] = useSearchParams();
  const rangeId = RANGES.find((r) => r.id === sp.get("range"))?.id ?? "90";
  const range = RANGES.find((r) => r.id === rangeId) ?? RANGES[1];
  const definition = sp.get("definition") ?? "";
  const now = useNow(60_000);
  const today = todayIn("Asia/Kolkata", now);

  const filters: HistoryFilters = {};
  if (definition) filters.definition = definition;
  if (range.days) filters.from = addDays(today, -(range.days - 1));

  const defs = useDefinitions();
  const q = useResultsHistory(filters, PAGE);
  const pages = q.data?.pages.length ?? 0;

  // Walk the cursor automatically, within the cap, so the figures cover the whole range.
  useEffect(() => {
    if (q.hasNextPage && !q.isFetchingNextPage && !q.isFetchNextPageError && pages < MAX_PAGES) void q.fetchNextPage();
  }, [q, pages]);

  const results = useMemo(() => q.data?.pages.flatMap((p) => p.data) ?? [], [q.data]);
  const stats = useMemo(() => entryStats(results), [results]);
  const top4 = useMemo(() => topEntries(stats, isFourDigit, 10), [stats]);
  const top5 = useMemo(() => topEntries(stats, isFiveDigit, 5), [stats]);
  const repeats = useMemo(() => consecutiveRepeats(results), [results]);
  const streaks = useMemo(() => longestStreaks(results, 5), [results]);
  const digits = useMemo(() => lastDigitCounts(results), [results]);
  const [picked, setPicked] = useState<string | null>(null);
  const [long, setLong] = useState(false);
  const star = top4.find((s) => s.entry === picked) ?? top4[0];
  const starHits = useMemo(() => (star ? findEntryHits(results, star.entry) : []), [results, star]);
  const draws = useMemo(() => [...new Map(results.map((r) => [r.definition_id, { id: r.definition_id, name: r.draw_name }])).values()].sort((a, b) => shortDraw(a.name).localeCompare(shortDraw(b.name))), [results]);
  const first = results.at(-1)?.draw_date ?? today;
  const latest = results[0]?.draw_date ?? today;
  const ladder = long ? top5 : top4;
  const walking = q.hasNextPage && pages < MAX_PAGES && !q.isFetchNextPageError;
  const capped = q.hasNextPage && pages >= MAX_PAGES;

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    setSp(next, { replace: true });
  };

  return (
    <>
      <header className="obs">
        <div className="obs__head">
          <h1>Number observatory</h1>
          <p>Look up any number, or tap a star to see where it has appeared.</p>
          <NumberSearch />
        </div>
        <Observatory stars={top4} selected={star?.entry ?? null} onSelect={setPicked} busy={q.isPending || walking} />
        <div className="obs__read">
          {star ? (
            <>
              <p className="obs__pick" aria-live="polite" data-testid="star-readout"><b>{star.entry}</b><span>appeared {star.count} times, last on {formatDrawDate(star.lastDate, "short")}</span></p>
              <Track hits={starHits} draws={draws} from={first} to={latest} />
              <Link className="btn" to={numberPath(star.entry)}>See its full history</Link>
              <p className="obs__hint">Bigger star = appeared more often. The line joins them from 1st to {top4.length}th.</p>
            </>
          ) : <p className="obs__hint">{q.isPending || walking ? "Reading the published results…" : "No 4-digit number appeared twice here."}</p>}
        </div>
      </header>

      <div className="scope">
        <div className="seg" role="group" aria-label="Date range">
          {RANGES.map((r) => <button key={r.id} type="button" aria-pressed={r.id === rangeId} onClick={() => set("range", r.id === "90" ? "" : r.id)}>{r.label}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Draw">
          <button type="button" aria-pressed={!definition} onClick={() => set("definition", "")}>All draws</button>
          {defs.data?.data.map((d) => <button key={d.id} type="button" aria-label={d.name} aria-pressed={definition === d.id} onClick={() => set("definition", d.id)}>{shortDraw(d.name)}</button>)}
        </div>
        {results.length ? (
          <p className="card__meta" aria-live="polite" data-testid="insights-coverage">
            {walking ? "Scanning… " : ""}
            {results.length} published results from {formatDrawDate(first)} to {formatDrawDate(latest)}.
            {capped ? ` Limited to the latest ${MAX_PAGES * PAGE}.` : ""}
            {q.isFetchNextPageError ? " Older results could not be loaded." : ""}
          </p>
        ) : null}
      </div>
      <IndependenceNote />

      {q.isPending ? (
        <LoadingBlock label="Scanning published results" lines={6} />
      ) : q.isError && !q.isFetchNextPageError ? (
        <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
      ) : results.length === 0 ? (
        <EmptyBlock title="No published results in this range">Choose a wider range or another draw.</EmptyBlock>
      ) : (
        <>
          <DigitChart counts={digits} />

          <section className="card board-card">
            <h2 className="card__title">{long ? "Most frequent 5-digit entries" : "Most frequent 4-digit entries"}</h2>
            <div className="seg" role="group" aria-label="Number length">
              <button type="button" aria-pressed={!long} onClick={() => setLong(false)}>4 digits</button>
              <button type="button" aria-pressed={long} onClick={() => setLong(true)}>5 digits</button>
            </div>
            {ladder.length === 0 ? <p className="card__meta">No entry appeared more than once.</p> : (
              <ol className="ladder">
                {ladder.map((i) => (
                  <li key={i.entry}>
                    <Link to={numberPath(i.entry)} title={i.tiers.join(", ")}><b>{i.entry}</b><i style={{ width: `${(i.count / (ladder[0]?.count ?? 1)) * 100}%` }} aria-hidden="true" /><span>{i.count}×</span></Link>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="grid-2">
            <div className="card board-card">
              <h2 className="card__title">Back in the very next draw</h2>
              <p className="card__meta" data-testid="repeat-count">
                {repeats.length} {repeats.length === 1 ? "time" : "times"} an entry reappeared in the next published result of the same draw.
              </p>
              <ul className="links">
                {repeats.slice(0, 5).map((r) => (
                  <li key={`${r.entry}-${r.current.draw_id}`}>
                    <Link to={numberPath(r.entry)}><b>{r.entry}</b><Chain n={2} /><small>{shortDraw(r.drawName)}<br />{formatDrawDate(r.previous.draw_date, "short")} → {formatDrawDate(r.current.draw_date, "short")}</small></Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card board-card">
              <h2 className="card__title">Longest runs in a row</h2>
              <p className="card__meta">{streaks.length ? "Each dot is one result of the same draw, one after another." : "No entry appeared in more than one consecutive result."}</p>
              <ul className="links">
                {streaks.map((s) => (
                  <li key={`${s.entry}-${s.from}`}>
                    <Link to={numberPath(s.entry)}><b>{s.entry}</b><Chain n={s.length} /><small>{shortDraw(s.drawName)}, {s.length} in a row<br />{formatDrawDate(s.from, "short")} → {formatDrawDate(s.to, "short")}</small></Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <p className="card__meta">
            <Link className="section__link" to="/about">How results work →</Link>
          </p>
        </>
      )}
    </>
  );
}

function Chain({ n }: { n: number }) {
  return <span className="chain" aria-hidden="true">{Array.from({ length: Math.min(n, 4) }, (_, i) => <i key={i} />)}</span>;
}
