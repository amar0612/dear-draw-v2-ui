import type { CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useResultsHistory } from "../api/queries";
import { AdSlot } from "../components/AdSlot";
import { NightSky, Telescope } from "../components/insights/Observatory";
import { Nightfall } from "../components/insights/Nightfall";
import { Reveal } from "../components/insights/Reveal";
import { Track } from "../components/insights/Track";
import { LiveNumber } from "../components/LiveNumber";
import { NumberSearch } from "../components/NumberSearch";
import { IndependenceNote } from "../components/IndependenceNote";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { IconChevronLeft, IconChevronRight, IconCrown, IconHourglass } from "../components/icons";
import { parseDrawId } from "../domain/drawId";
import { countByTier, dueSummary, ENDING_RE, endingPath, ENTRY_RE, findEndingHits, findEntryHits, formatDays, hitGaps, numberPath, type HitGap } from "../domain/numberHistory";
import { shortDraw } from "../domain/insights";
import { endingKey } from "../domain/warmth";
import { MatchedEntry } from "../components/HitPopup";
import { formatDrawDate, formatTime, todayIn } from "../domain/time";
import { NotFoundPage } from "./NotFoundPage";

function gapText(g: HitGap): string {
  if (g.kind === "same-draw") return "Same draw, another prize";
  if (g.kind === "first") return "First hit in the searched results";
  return g.days === 0 ? "Same day as the previous hit" : `Came after ${formatDays(g.days)} without a hit`;
}

/** Space on the trail for a wait: grows with the days, within reason. */
function waitSpace(g: HitGap | undefined): number {
  return g?.kind === "days" ? Math.round(14 + Math.min(80, Math.sqrt(g.days) * 11)) : 12;
}

/** Published results scanned per request (the contract's maximum page size). */
const SCAN_PAGE = 100;

export function NumberPage() {
  const { entry = "" } = useParams();
  const [sp] = useSearchParams();
  const from = sp.get("from");
  const fromDraw = from && parseDrawId(from) ? from : null;
  const byEnding = sp.get("match") === "ending";
  const valid = byEnding ? ENDING_RE.test(entry) : ENTRY_RE.test(entry);
  const ending = endingKey(entry);
  const fromQs = fromDraw ? `from=${encodeURIComponent(fromDraw)}` : "";
  // Walks GET /v1/results with no filters: the same opaque-cursor walk as the explorer.
  const q = useResultsHistory({}, SCAN_PAGE, valid);

  if (!valid) return <NotFoundPage title="Unknown number" text="That isn't a prize entry." />;

  const scanned = q.data?.pages.flatMap((p) => p.data) ?? [];
  const hits = byEnding ? findEndingHits(scanned, entry) : findEntryHits(scanned, entry);
  const byTier = countByTier(hits);
  const gaps = hitGaps(hits);
  const due = dueSummary(hits, todayIn(scanned[0]?.time_zone ?? "Asia/Kolkata"));
  const newest = scanned[0]?.draw_date;
  const oldest = scanned[scanned.length - 1]?.draw_date;

  return (
    <>
      <header className="obs obs--number">
        <NightSky><Telescope reach={72} /></NightSky>
        {fromDraw ? (
          <Link className="section__link" to={`/draws/${encodeURIComponent(fromDraw)}`}>
            <IconChevronLeft style={{ width: 14, height: 14, verticalAlign: "-2px" }} /> Back to draw
          </Link>
        ) : null}
        <p className="hud-label">Number history</p>
        <h1 className="page-title number-title">
          <LiveNumber value={entry} size="hero" testId="number-title" />
        </h1>
        <p className="lede">
          {byEnding
            ? "Every published entry ending in these four digits, in any prize tier, with its draw, date and time. Prize rules are not applied."
            : "Every published result where this exact entry appears, with its prize tier, draw and time. Prize rules are not applied."}
        </p>
        {ending && (byEnding || ending !== entry) ? (
          <div className="chips" role="group" aria-label="Match">
            <Link className={`chip${byEnding ? "" : " is-active"}`} aria-current={byEnding ? undefined : "true"} to={`${numberPath(byEnding ? ending : entry)}${fromQs ? `?${fromQs}` : ""}`}>
              Exact entry
            </Link>
            <Link className={`chip${byEnding ? " is-active" : ""}`} aria-current={byEnding ? "true" : undefined} to={`${endingPath(ending)}${fromQs ? `&${fromQs}` : ""}`}>
              Last 4 digits
            </Link>
          </div>
        ) : null}
        {q.data ? (
          <p className="obs__count"><b data-testid="hit-count">{hits.length}</b> {hits.length === 1 ? "appearance" : "appearances"}{byTier[0] ? `, most often ${byTier[0].label}` : ""}</p>
        ) : null}
      </header>
      <NumberSearch key={entry} compact />

      {q.isPending ? (
        <LoadingBlock label="Scanning published results" lines={5} />
      ) : q.isError && !q.isFetchNextPageError ? (
        <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <dl className="numfacts numfacts--2" aria-label="Summary">
            <div><dt>Last seen</dt><dd>{hits[0] ? formatDrawDate(hits[0].result.draw_date) : "—"}</dd></div>
            <div data-testid="due-now"><dt>Not hit for</dt><dd>{due.sinceLast === null ? "—" : due.sinceLast === 0 ? "Hit today" : formatDays(due.sinceLast)}</dd></div>
            <div><dt>Longest gap</dt><dd>{due.longest === null ? "—" : formatDays(due.longest)}</dd></div>
            <div><dt>Average gap</dt><dd>{due.average === null ? "—" : formatDays(due.average)}</dd></div>
          </dl>

          <p className="card__meta" data-testid="scan-coverage">
            {scanned.length > 0 && oldest && newest
              ? `Searched ${scanned.length} published results from ${formatDrawDate(oldest)} to ${formatDrawDate(newest)}.`
              : "There are no published results to search."}
            {q.hasNextPage ? " Older results exist and have not been searched yet." : scanned.length > 0 ? " This covers every published result." : ""}
          </p>

          {hits.length > 1 ? <IndependenceNote /> : null}
          <Nightfall>
          <Reveal className="journey">
          <h2>{hits.length ? "Its journey so far" : "A quiet sky"}</h2>
          <p>{hits.length > 1 ? "Newest first. The longer the trail between two stars, the longer the wait." : hits.length ? "One star for its one appearance." : "No star for this number yet."}</p>
          {hits.length > 0 && oldest && newest ? <div className="track-card"><Track hits={hits} draws={[...new Map(scanned.map((x) => [x.definition_id, { id: x.definition_id, name: x.draw_name }])).values()].sort((x, y) => shortDraw(x.name).localeCompare(shortDraw(y.name)))} from={oldest} to={newest} /></div> : null}

          {hits.length === 0 ? (
            <EmptyBlock title="No appearances found">
              This entry does not appear in the published results searched{q.hasNextPage ? " so far" : ""}.
            </EmptyBlock>
          ) : (
            <ul className="trail-stars" aria-label="Appearances">
              {hits.map((h, i) => (
                <li key={`${h.result.draw_id}-${h.tierId}-${i}`} className={h.tierIndex === 0 ? "is-top" : undefined} style={{ "--gap": `${waitSpace(gaps[i - 1])}px` } as CSSProperties}>
                  <Link to={`/draws/${encodeURIComponent(h.result.draw_id)}${ending ? `?hl=${ending}` : ""}`} className="result-row hit-row" data-testid="hit-row">
                    <span className="result-row__when">
                      <span className="result-row__date">{formatDrawDate(h.result.draw_date)}</span>
                      <span className="result-row__draw">
                        {h.result.draw_name}
                        {h.result.scheduled_at ? ` · ${formatTime(h.result.scheduled_at, h.result.time_zone)}` : ""}
                      </span>
                      {gaps[i] ? (
                        <span className={`hit-row__gap is-${gaps[i].kind}`} data-testid="hit-gap">
                          <IconHourglass aria-hidden="true" />
                          {gapText(gaps[i])}
                        </span>
                      ) : null}
                    </span>
                    <span className="hit-row__tier">
                      {h.tierIndex === 0 ? <IconCrown className="crown" aria-hidden="true" /> : null}
                      {h.tierLabel}
                      {byEnding && h.entry && ending ? (
                        <small>
                          {" · "}
                          <MatchedEntry entry={h.entry} ending={ending} />
                        </small>
                      ) : null}
                      {h.position ? <small> · position {h.position}</small> : null}
                    </span>
                    <span className="result-row__badges">
                    </span>
                    <IconChevronRight className="result-row__chev" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {q.isFetchNextPageError ? <ErrorBlock error={q.error} onRetry={() => void q.fetchNextPage()} /> : null}
          {q.hasNextPage && !q.isFetchNextPageError ? (
            <button type="button" className="btn btn--block" onClick={() => void q.fetchNextPage()} disabled={q.isFetchingNextPage}>
              {q.isFetchingNextPage ? "Searching…" : `Search ${SCAN_PAGE} older results`}
            </button>
          ) : null}
          </Reveal>
          </Nightfall>
          {hits.length ? <AdSlot after={4} /> : null}
        </>
      )}
    </>
  );
}
