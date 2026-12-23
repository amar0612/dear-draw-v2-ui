import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router";
import type { Result } from "../api/types";
import { tierMetals } from "../domain/tierStyle";
import { useApiRuntime } from "../api/context";
import { MockBadge } from "./Badges";
import { useHitIndex } from "../hooks/useHitIndex";
import { endingKey, levelsByRank, pastHits, warmthOf, type PastHit, type WarmthLevel } from "../domain/warmth";
import { ENDING_RE } from "../domain/numberHistory";
import { HitPopup, type PopupOrigin } from "./HitPopup";
import { formatDrawDate } from "../domain/time";
import { Flames } from "./Flames";
import { SheetSearch } from "./SheetSearch";
import { NumberTiles } from "./home/NumberTiles";
import { IconCrown } from "./icons";
import "./sheet/sheet.css";

interface Open {
  level: WarmthLevel;
  entry: string;
  tierLabel: string;
  hits: PastHit[];
  origin: PopupOrigin | null;
}

/** Key to the colours; the swatches use the same styles as the numbers. The full rule opens on request. */
function WarmthLegend({ scanned, oldest, loading, capped }: { scanned: number; oldest: string | null; loading: boolean; capped: boolean }) {
  return (
    <details className="key" data-testid="warmth-legend">
      <summary>
        <span>Won before: less</span>
        <span className="key__scale" aria-hidden="true">{[1, 2, 3, 4].map((h) => <i key={h} data-heat={h} />)}</span>
        <span>more</span>
      </summary>
      <p>
        Longer, redder line = its last four digits won more often, and in higher prizes, before this draw, compared with the other numbers on this sheet. Flames = it was a 1st prize before. No line = no earlier win. Past wins do not change any future draw.
        {loading ? " Reading history…" : scanned > 0 && oldest ? ` Based on ${scanned} results since ${formatDrawDate(oldest, "short")}${capped ? " (latest only)" : ""}.` : ""}
      </p>
    </details>
  );
}

/**
 * Renders result.tiers exactly as given: tier order, labels and entry order
 * come from the API. Positions are shown only when a tier is `ordered`; the
 * first tier in the array is given headline styling. Warmth is computed only
 * from earlier published results and never changes what is displayed.
 */
export function ResultBoard({ result }: { result: Result }) {
  const { mode } = useApiRuntime();
  const history = useHitIndex();
  const [sp] = useSearchParams();
  const hl = sp.get("hl");
  const highlight = hl && ENDING_RE.test(hl) ? hl : null;
  const [open, setOpen] = useState<Open | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(null), []);

  const byEntry = useMemo(() => {
    const m = new Map<string, PastHit[]>();
    if (!history.index) return m;
    for (const t of result.tiers) for (const e of t.entries) if (!m.has(e)) m.set(e, pastHits(history.index, e, result));
    return m;
  }, [history.index, result]);

  const levels = useMemo(() => {
    const entries = [...byEntry.keys()];
    const ranked = levelsByRank(entries.map((e) => warmthOf(byEntry.get(e) ?? []).score));
    return new Map(entries.map((e, i) => [e, ranked[i] ?? 0]));
  }, [byEntry]);

  // The ribbon marks the prize being read. Without an observer it simply stays on the first.
  const [reading, setReading] = useState(result.tiers[0]?.id);
  useEffect(() => {
    const board = boardRef.current;
    if (!board || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) setReading((e.target as HTMLElement).dataset.tier); }, { rootMargin: "-170px 0px -70% 0px" });
    board.querySelectorAll("[data-tier]").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, [result]);

  // Arriving from a pop-up or history row: bring the highlighted number into view.
  useEffect(() => {
    if (!highlight) return;
    const el = boardRef.current?.querySelector<HTMLElement>(".is-highlight");
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [highlight, result.draw_id]);

  const onPick = (entry: string, tierLabel: string, hits: PastHit[], level: WarmthLevel) => (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOpen({ level, entry, tierLabel, hits, origin: r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null });
  };

  const metals = tierMetals(result);
  const jump = (id: string) => boardRef.current?.querySelector(`#tier-${CSS.escape(`${result.draw_id}-${id}`)}`)?.scrollIntoView?.({ block: "start", behavior: "smooth" });

  return (
    <div className="board" data-testid="result-board" ref={boardRef}>
      {mode === "mock" ? (
        <p className="board__mock">
          <MockBadge /> Generated for development. Not a real lottery result.
        </p>
      ) : null}
      <SheetSearch result={result} />
      <WarmthLegend scanned={history.scanned} oldest={history.oldest} loading={history.loading} capped={history.capped} />
      <nav className="ribbon" aria-label="Jump to a prize">
        {result.tiers.map((t, i) => metals[i] === "echo" ? null : (
          <button key={t.id} type="button" data-metal={metals[i]} aria-label={`Go to ${t.label}`} aria-current={reading === t.id || undefined} onClick={() => jump(t.id)}>
            {t.label.split(" ")[0]}
          </button>
        ))}
      </nav>
      {result.tiers.map((tier, i) => {
        const headline = i === 0;
        return (
          <section key={tier.id} className="prize" data-metal={metals[i]} data-tier={metals[i] === "echo" ? result.tiers[0]?.id : tier.id} aria-labelledby={`tier-${result.draw_id}-${tier.id}`}>
            <h3 id={`tier-${result.draw_id}-${tier.id}`}>
              {headline ? <IconCrown aria-hidden="true" /> : null}
              <span>{tier.label}</span>
            </h3>
            {tier.entries.length > 1 ? (
              <p className="prize__count">
                {tier.entries.length} numbers{tier.ordered ? "" : ", low to high"}
              </p>
            ) : null}
            <ol>
              {tier.entries.map((entry, idx) => {
                const hits = byEntry.get(entry) ?? [];
                const w = { fire: warmthOf(hits).fire, level: levels.get(entry) ?? 0 };
                const lit = highlight !== null && endingKey(entry) === highlight;
                const cls = `cell${headline ? " cell--top" : ""}${w.fire && !headline ? " is-fire" : ""}${lit ? " is-highlight" : ""}`;
                const body = (
                  <>
                    {w.fire && !headline ? <Flames /> : null}
                    {tier.ordered && tier.entries.length > 1 ? <span className="cell__pos">{idx + 1}</span> : null}
                    {headline ? <NumberTiles value={entry} /> : <span>{entry}</span>}
                  </>
                );
                return (
                  <li key={`${entry}-${idx}`}>
                    {hits.length > 0 ? (
                      <button
                        type="button"
                        className={cls}
                        onClick={onPick(entry, tier.label, hits, w.level)}
                        aria-haspopup="dialog"
                        aria-label={`${entry}: won ${hits.length} ${hits.length === 1 ? "time" : "times"} before${w.fire ? ", including 1st prize" : ""}. Show past wins`}
                        data-heat={w.level}
                        data-fire={w.fire || undefined}
                      >
                        {body}
                      </button>
                    ) : (
                      <span className={cls} data-heat={0}>
                        {body}
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      <p className="board__note">
        Tap a warm number to see when it won before.
        <small>
          Format {result.format.id} v{result.format.version}. Entries are listed in the order published{result.tiers.some((t) => !t.ordered) ? "; in sorted tiers position carries no meaning" : ""}.
        </small>
      </p>
      {open ? <HitPopup level={open.level} entry={open.entry} tierLabel={open.tierLabel} current={result} hits={open.hits} origin={open.origin} onClose={close} /> : null}
    </div>
  );
}
