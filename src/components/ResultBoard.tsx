import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { useSearchParams } from "react-router";
import type { Result } from "../api/types";
import { LiveNumber } from "./LiveNumber";
import { useApiRuntime } from "../api/context";
import { MockBadge } from "./Badges";
import { useHitIndex } from "../hooks/useHitIndex";
import { endingKey, levelsByRank, pastHits, warmthOf, type PastHit, type WarmthLevel } from "../domain/warmth";
import { ENDING_RE } from "../domain/numberHistory";
import { HitPopup, type PopupOrigin } from "./HitPopup";
import { formatDrawDate } from "../domain/time";
import { Flames } from "./Flames";
import { SheetSearch } from "./SheetSearch";
import { IconCrown } from "./icons";

interface Open {
  level: WarmthLevel;
  entry: string;
  tierLabel: string;
  hits: PastHit[];
  origin: PopupOrigin | null;
}

/** Legend for the warm scale; the swatches use the same classes as the entries. */
function WarmthLegend({ scanned, oldest, loading, capped }: { scanned: number; oldest: string | null; loading: boolean; capped: boolean }) {
  return (
    <div className="warmth-legend" data-testid="warmth-legend">
      <span className="warmth-legend__scale" aria-hidden="true">
        <span className="heat-swatch heat-0" />
        <span className="heat-swatch heat-1" />
        <span className="heat-swatch heat-2" />
        <span className="heat-swatch heat-3" />
        <span className="heat-swatch heat-4" />
        <span className="heat-swatch heat-4 is-fire" />
      </span>
      <span>
        Warmer = its last four digits won more often, and in higher prizes, before this draw, compared with the other numbers on this sheet. Fire border = was a 1st prize.
        {loading ? " Reading history…" : scanned > 0 && oldest ? ` Based on ${scanned} results since ${formatDrawDate(oldest, "short")}${capped ? " (latest only)" : ""}.` : ""}
      </span>
    </div>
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

  return (
    <div className={`board${mode === "mock" ? " board--mock" : ""}`} data-testid="result-board" ref={boardRef}>
      {mode === "mock" ? (
        <p className="board__watermark">
          <MockBadge /> Generated for development. Not a real lottery result.
        </p>
      ) : null}
      <div className="board__tools">
        <WarmthLegend scanned={history.scanned} oldest={history.oldest} loading={history.loading} capped={history.capped} />
        <SheetSearch result={result} />
      </div>
      {result.tiers.map((tier, i) => {
        const headline = i === 0;
        const wide = tier.entries.some((e) => e.length > 5);
        return (
          <section key={tier.id} className={`tier${headline ? " tier--headline" : ""}`} aria-labelledby={`tier-${result.draw_id}-${tier.id}`}>
            <div className="tier__head">
              <h3 className="tier__label" id={`tier-${result.draw_id}-${tier.id}`}>
                {headline ? <IconCrown className="crown" aria-hidden="true" /> : null}
                {tier.label}
              </h3>
              <span className="tier__count">
                {tier.entries.length} {tier.entries.length === 1 ? "entry" : "entries"}
                {tier.entries.length > 1 && !tier.ordered ? " · sorted" : ""}
              </span>
            </div>
            <ol className={`tier__entries${wide ? " tier__entries--wide" : ""}`}>
              {tier.entries.map((entry, idx) => {
                const hits = byEntry.get(entry) ?? [];
                const w = { fire: warmthOf(hits).fire, level: levels.get(entry) ?? 0 };
                const lit = highlight !== null && endingKey(entry) === highlight;
                const cls = `tier__entry heat-${w.level}${w.fire ? " is-fire" : ""}${lit ? " is-highlight" : ""}`;
                const style = { "--i": idx } as CSSProperties;
                const body = (
                  <>
                    {w.fire ? <Flames /> : null}
                    {tier.ordered && tier.entries.length > 1 ? <span className="tier__pos">{idx + 1}</span> : null}
                    {headline ? <LiveNumber value={entry} size="lg" /> : <span className="tier__value">{entry}</span>}
                  </>
                );
                return (
                  <li key={`${entry}-${idx}`}>
                    {hits.length > 0 ? (
                      <button
                        type="button"
                        className={cls}
                        style={style}
                        onClick={onPick(entry, tier.label, hits, w.level)}
                        aria-haspopup="dialog"
                        aria-label={`${entry}: won ${hits.length} ${hits.length === 1 ? "time" : "times"} before${w.fire ? ", including 1st prize" : ""}. Show past wins`}
                        data-heat={w.level}
                        data-fire={w.fire || undefined}
                      >
                        {body}
                      </button>
                    ) : (
                      <span className={cls} style={style} data-heat={0}>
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
      <p className="tier__hint">Tap a warm number to see when and in which prize it won before.</p>
      <p className="tier__note">
        Format {result.format.id} v{result.format.version}. Entries are listed in the order published{result.tiers.some((t) => !t.ordered) ? "; in sorted tiers position carries no meaning" : ""}.
      </p>
      {open ? <HitPopup level={open.level} entry={open.entry} tierLabel={open.tierLabel} current={result} hits={open.hits} origin={open.origin} onClose={close} /> : null}
    </div>
  );
}
