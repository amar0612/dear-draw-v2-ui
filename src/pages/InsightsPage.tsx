import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { useDefinitions, useResultsHistory, type HistoryFilters } from "../api/queries";
import { HeatGrid } from "../components/HeatGrid";
import { IndependenceNote } from "../components/IndependenceNote";
import { NumberSearch } from "../components/NumberSearch";
import { PageHead } from "../components/PageHead";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { consecutiveRepeats, entryStats, fourDigitGrid, isFiveDigit, isFourDigit, longestStreaks, topEntries } from "../domain/insights";
import { numberPath } from "../domain/numberHistory";
import { addDays, formatDrawDate, todayIn } from "../domain/time";
import { useNow } from "../hooks/useNow";

const PAGE = 100;
/** Upper bound of the automatic walk: 2,000 published results. */
const MAX_PAGES = 20;
const RANGES = [
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
  { id: "all", label: "All available", days: null }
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
  const grid = useMemo(() => fourDigitGrid(stats), [stats]);
  const top4 = useMemo(() => topEntries(stats, isFourDigit, 10), [stats]);
  const top5 = useMemo(() => topEntries(stats, isFiveDigit, 5), [stats]);
  const repeats = useMemo(() => consecutiveRepeats(results), [results]);
  const streaks = useMemo(() => longestStreaks(results, 5), [results]);
  const unseen = grid.reduce((a, c) => a + (c === 0 ? 1 : 0), 0);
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
      <PageHead
        eyebrow="Number insights"
        title="Patterns in published results"
        lede="Look up any number, see how often each 4-digit entry has appeared, and spot repeats across consecutive draws."
      />
      <NumberSearch />
      <IndependenceNote />

      <div className="card card--flat filters">
        <div className="chips" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button key={r.id} type="button" className="chip" aria-pressed={r.id === rangeId} onClick={() => set("range", r.id === "90" ? "" : r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="field__label">Draw</span>
          <select className="select" value={definition} onChange={(e) => set("definition", e.target.value)}>
            <option value="">All draws</option>
            {defs.data?.data.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {q.isPending ? (
        <LoadingBlock label="Scanning published results" lines={6} />
      ) : q.isError && !q.isFetchNextPageError ? (
        <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
      ) : results.length === 0 ? (
        <EmptyBlock title="No published results in this range">Choose a wider range or another draw.</EmptyBlock>
      ) : (
        <>
          <p className="card__meta" aria-live="polite" data-testid="insights-coverage">
            {walking ? "Scanning… " : ""}
            {results.length} published results from {formatDrawDate(results.at(-1)?.draw_date ?? today)} to {formatDrawDate(results[0]?.draw_date ?? today)}.
            {capped ? ` Limited to the latest ${MAX_PAGES * PAGE}.` : ""}
            {q.isFetchNextPageError ? " Older results could not be loaded." : ""}
          </p>

          <section className="insights">
            <div className="card insights__grid">
              <div className="card__head">
                <div>
                  <p className="hud-label">Heat grid</p>
                  <h2 className="card__title">4-digit entries, 0000–9999</h2>
                  <p className="card__meta">Rows are the first two digits, columns the last two. Tap a cell for its history.</p>
                </div>
              </div>
              <HeatGrid counts={grid} label="Heat grid of 4-digit entries" />
              <p className="card__meta">
                {10000 - unseen} of 10,000 appeared at least once; {unseen.toLocaleString("en-IN")} did not appear in this range.
              </p>
            </div>

            <div className="insights__side">
              <RankList title="Most frequent 4-digit entries" items={top4.map((s) => ({ entry: s.entry, count: s.count, sub: s.tiers.join(", ") }))} />
              <RankList title="Most frequent 5-digit entries" items={top5.map((s) => ({ entry: s.entry, count: s.count, sub: s.tiers.join(", ") }))} />
            </div>
          </section>

          <section className="grid-2">
            <div className="card">
              <p className="hud-label">Back-to-back</p>
              <h2 className="card__title">Repeated in the next draw</h2>
              <p className="card__meta" data-testid="repeat-count">
                {repeats.length} {repeats.length === 1 ? "time" : "times"} an entry reappeared in the next published result of the same draw.
              </p>
              <ul className="rank">
                {repeats.slice(0, 8).map((r) => (
                  <li key={`${r.entry}-${r.current.draw_id}`}>
                    <Link to={numberPath(r.entry)} className="rank__row">
                      <b className="mono">{r.entry}</b>
                      <span>
                        {r.drawName.replace(/^Nagaland /, "")} · {formatDrawDate(r.previous.draw_date, "short")} → {formatDrawDate(r.current.draw_date, "short")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <p className="hud-label">Runs</p>
              <h2 className="card__title">Longest consecutive runs</h2>
              <p className="card__meta">Entries that appeared in several published results of the same draw in a row.</p>
              {streaks.length === 0 ? (
                <p className="card__meta">No entry appeared in more than one consecutive result.</p>
              ) : (
                <ul className="rank">
                  {streaks.map((s) => (
                    <li key={`${s.entry}-${s.from}`}>
                      <Link to={numberPath(s.entry)} className="rank__row">
                        <b className="mono">{s.entry}</b>
                        <span>
                          {s.length} in a row · {s.drawName.replace(/^Nagaland /, "")} · {formatDrawDate(s.from, "short")}–{formatDrawDate(s.to, "short")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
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

function RankList({ title, items }: { title: string; items: { entry: string; count: number; sub: string }[] }) {
  const max = items[0]?.count ?? 1;
  return (
    <div className="card">
      <h2 className="card__title">{title}</h2>
      {items.length === 0 ? (
        <p className="card__meta">No entry appeared more than once.</p>
      ) : (
        <ol className="rank">
          {items.map((i) => (
            <li key={i.entry}>
              <Link to={numberPath(i.entry)} className="rank__row" title={i.sub}>
                <b className="mono">{i.entry}</b>
                <span className="rank__bar" style={{ width: `${(i.count / max) * 100}%` }} aria-hidden="true" />
                <span className="rank__count">{i.count}×</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
