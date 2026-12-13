import { Link, useParams, useSearchParams } from "react-router";
import { useResultsHistory } from "../api/queries";
import { VerificationBadge } from "../components/Badges";
import { HitTimeline } from "../components/HitTimeline";
import { LiveNumber } from "../components/LiveNumber";
import { NumberSearch } from "../components/NumberSearch";
import { IndependenceNote } from "../components/IndependenceNote";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "../components/StatusBlocks";
import { IconChevronLeft, IconChevronRight, IconCrown, IconHourglass } from "../components/icons";
import { displayVerification } from "../domain/drawView";
import { parseDrawId } from "../domain/drawId";
import { countByTier, dueSummary, ENDING_RE, endingPath, ENTRY_RE, findEndingHits, findEntryHits, formatDays, hitGaps, numberPath, type HitGap } from "../domain/numberHistory";
import { endingKey } from "../domain/warmth";
import { MatchedEntry } from "../components/HitPopup";
import { formatDrawDate, formatTime, todayIn } from "../domain/time";
import { NotFoundPage } from "./NotFoundPage";

function gapText(g: HitGap): string {
  if (g.kind === "same-draw") return "Same draw, another prize";
  if (g.kind === "first") return "First hit in the searched results";
  return g.days === 0 ? "Same day as the previous hit" : `Came after ${formatDays(g.days)} without a hit`;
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
      <header className="page-head">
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
      </header>
      <NumberSearch key={entry} compact />

      {q.isPending ? (
        <LoadingBlock label="Scanning published results" lines={5} />
      ) : q.isError && !q.isFetchNextPageError ? (
        <ErrorBlock error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <section className="stat-grid stat-grid--3" aria-label="Summary">
            <div className="stat hud">
              <span className="hud-label">Appearances</span>
              <span className="stat__value" data-testid="hit-count">{hits.length}</span>
            </div>
            <div className="stat hud">
              <span className="hud-label">Last seen</span>
              <span className="stat__value stat__value--sm">{hits[0] ? formatDrawDate(hits[0].result.draw_date) : "—"}</span>
            </div>
            <div className="stat hud stat--due" data-testid="due-now">
              <span className="hud-label">Not hit for</span>
              <span className="stat__value stat__value--sm">{due.sinceLast === null ? "—" : due.sinceLast === 0 ? "Hit today" : formatDays(due.sinceLast)}</span>
            </div>
            <div className="stat hud">
              <span className="hud-label">Longest gap</span>
              <span className="stat__value stat__value--sm">{due.longest === null ? "—" : formatDays(due.longest)}</span>
            </div>
            <div className="stat hud">
              <span className="hud-label">Average gap</span>
              <span className="stat__value stat__value--sm">{due.average === null ? "—" : formatDays(due.average)}</span>
            </div>
            <div className="stat hud">
              <span className="hud-label">Most often</span>
              <span className="stat__value stat__value--sm">{byTier[0] ? `${byTier[0].label} ×${byTier[0].count}` : "—"}</span>
            </div>
          </section>

          <p className="card__meta" data-testid="scan-coverage">
            {scanned.length > 0 && oldest && newest
              ? `Searched ${scanned.length} published results from ${formatDrawDate(oldest)} to ${formatDrawDate(newest)}.`
              : "There are no published results to search."}
            {q.hasNextPage ? " Older results exist and have not been searched yet." : scanned.length > 0 ? " This covers every published result." : ""}
          </p>

          {hits.length > 1 ? <IndependenceNote /> : null}
          {hits.length > 0 && oldest && newest ? <HitTimeline hits={hits} from={oldest} to={newest} /> : null}

          {hits.length === 0 ? (
            <EmptyBlock title="No appearances found">
              This entry does not appear in the published results searched{q.hasNextPage ? " so far" : ""}.
            </EmptyBlock>
          ) : (
            <ul className="result-list" aria-label="Appearances">
              {hits.map((h, i) => (
                <li key={`${h.result.draw_id}-${h.tierId}-${i}`}>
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
                      <VerificationBadge verification={displayVerification(h.result)} />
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
        </>
      )}
    </>
  );
}
