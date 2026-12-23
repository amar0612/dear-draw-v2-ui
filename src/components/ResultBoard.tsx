import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { Result } from "../api/types";
import { tierMetals } from "../domain/tierStyle";
import { useApiRuntime } from "../api/context";
import { RESULTS_ONLY } from "../app/features";
import { MockBadge } from "./Badges";
import { useHitIndex } from "../hooks/useHitIndex";
import { useReading } from "../hooks/useReading";
import { endingKey, levelsByRank, pastHits, warmthOf, type PastHit } from "../domain/warmth";
import { ENDING_RE } from "../domain/numberHistory";
import { displayVerification } from "../domain/drawView";
import { HitPopup } from "./HitPopup";
import type { Key } from "../i18n";
import { useResultText } from "../i18n/format";
import { formatDrawDate } from "../domain/time";
import { Flames } from "./Flames";
import { SheetSearch } from "./SheetSearch";
import { NumberTiles } from "./home/NumberTiles";
import "./sheet/sheet.css";

interface Open {
  entry: string;
  tierLabel: string;
  hits: PastHit[];
}

/** Tells people which part of their ticket to hold against a prize. */
function compareWith(entries: string[]): Key {
  if (entries.every((e) => /^\d{4}$/.test(e))) return "r.check4";
  if (entries.every((e) => /^\d{5}$/.test(e))) return "r.check5";
  return "r.checkSeries";
}

/** A long sorted prize is split by first digit, so a number is quick to find. Nothing is reordered. */
function groupsOf(tier: Result["tiers"][number]): { from: number; starts: string | null; entries: string[] }[] {
  const { entries } = tier;
  const sorted = entries.every((e, i) => i === 0 || (entries[i - 1] ?? "") <= e);
  if (tier.ordered || !sorted || entries.length < 50) return [{ from: 0, starts: null, entries }];
  const out: { from: number; starts: string; entries: string[] }[] = [];
  entries.forEach((e, i) => {
    const last = out[out.length - 1];
    if (last && last.starts === e[0]) last.entries.push(e);
    else out.push({ from: i, starts: e[0] ?? "", entries: [e] });
  });
  return out;
}

const Rosette = () => (
  <svg viewBox="0 0 40 50" aria-hidden="true"><path d="M12 26 6 48l8-4 5 5 3-19zM28 26l6 22-8-4-5 5-3-19z" fill="var(--m-deep)" /><path d="M20 1l4.500 3.200 5.500-.2 1.600 5.200 4.600 3-1.900 5.200 1.900 5.200-4.600 3-1.600 5.200-5.500-.2L20 33.800l-4.500-3.200-5.500.2-1.600-5.200-4.600-3 1.900-5.200-1.900-5.200 4.600-3L10 4l5.500.2z" fill="var(--m1)" stroke="var(--m-deep)" strokeWidth="1.500" /><circle cx="20" cy="17.400" r="9.500" fill="var(--m2)" /><path d="M20 10.500l2.100 4.400 4.800.6-3.500 3.300.9 4.800-4.300-2.300-4.300 2.300.9-4.800-3.500-3.300 4.800-.6z" fill="#fff" /></svg>
);

/** Paper flags across the top of the board. */
const Bunting = () => (
  <svg className="bunting" viewBox="0 0 360 44" aria-hidden="true"><path d="M0 4Q90 26 180 12T360 4" fill="none" stroke="#3b2110" strokeWidth="2" />{[[18, 9], [52, 14.500], [86, 16.500], [120, 16], [154, 13.500], [206, 9.500], [240, 8], [274, 8], [308, 7.500], [342, 6]].map(([x, y], i) => <path key={x} d={`M${(x ?? 0) - 13} ${y}h26l-13 24z`} fill={["#c3291d", "#f3c451", "#1f7a55", "#fff6e2", "#2c5fb3"][i % 5]} />)}</svg>
);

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
  const { t: say, tier: name } = useResultText();
  const [beforeDigit = "", afterDigit = ""] = say("r.startsWith").split("{d}");
  const history = useHitIndex(!RESULTS_ONLY);
  const [sp] = useSearchParams();
  const hl = sp.get("hl");
  const highlight = hl && ENDING_RE.test(hl) ? hl : null;
  const [open, setOpen] = useState<Open | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(null), []);

  const byEntry = useMemo(() => {
    const m = new Map<string, PastHit[]>();
    if (RESULTS_ONLY || !history.index) return m;
    for (const t of result.tiers) for (const e of t.entries) if (!m.has(e)) m.set(e, pastHits(history.index, e, result));
    return m;
  }, [history.index, result]);

  const levels = useMemo(() => {
    const entries = [...byEntry.keys()];
    const ranked = levelsByRank(entries.map((e) => warmthOf(byEntry.get(e) ?? []).score));
    return new Map(entries.map((e, i) => [e, ranked[i] ?? 0]));
  }, [byEntry]);

  // The tabs mark the prize being read.
  const tabsRef = useRef<HTMLElement>(null);
  const [reading, holdTab] = useReading(boardRef, tabsRef, result.tiers[0]?.id, result);

  // Arriving from a pop-up or history row: bring the highlighted number into view.
  useEffect(() => {
    if (!highlight) return;
    const el = boardRef.current?.querySelector<HTMLElement>(".is-highlight");
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [highlight, result.draw_id]);

  const onPick = (entry: string, tierLabel: string, hits: PastHit[]) => () => setOpen({ entry, tierLabel, hits });

  const metals = tierMetals(result);
  const jump = (id: string) => {
    holdTab(id);
    boardRef.current?.querySelector(`[data-tier="${CSS.escape(id)}"]`)?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="board" data-testid="result-board" ref={boardRef}>
      <Bunting />
      <div className="pinned pinned--key">
        {mode === "mock" ? (
          <p className="board__mock">
            <MockBadge /> Generated for development. Not a real lottery result.
          </p>
        ) : null}
        {displayVerification(result) === "provisional" ? <p className="board__prov" data-testid="provisional">{say("r.provisional")}</p> : null}
        <SheetSearch result={result} />
        {RESULTS_ONLY ? null : <WarmthLegend scanned={history.scanned} oldest={history.oldest} loading={history.loading} capped={history.capped} />}
      </div>
      <nav className="ribbon" ref={tabsRef} aria-label={say("r.jump")}>
        {result.tiers.map((t, i) => metals[i] === "echo" ? null : (
          <button key={t.id} type="button" data-metal={metals[i]} aria-label={say("r.goTo", { prize: name(t.label) })} aria-current={reading === t.id || undefined} onClick={() => jump(t.id)}>
            {name(t.label).split(" ")[0]}
          </button>
        ))}
      </nav>
      {result.tiers.map((tier, i) => {
        const headline = i === 0;
        return (
          <section key={tier.id} className="pinned prize" data-metal={metals[i]} data-tier={metals[i] === "echo" ? result.tiers[0]?.id : tier.id} aria-labelledby={`tier-${result.draw_id}-${tier.id}`}>
            <h3 id={`tier-${result.draw_id}-${tier.id}`}>
              {metals[i] === "echo" ? null : <Rosette />}
              <span>{name(tier.label)}</span>
            </h3>
            <p className="prize__count">
              {tier.entries.length > 1 ? <b>{say(tier.ordered ? "r.count" : "r.countSorted", { n: tier.entries.length })}</b> : null}
              {say(compareWith(tier.entries))}
            </p>
            {groupsOf(tier).map((group) => (
            <Fragment key={group.from}>
            {group.starts ? <p className="prize__starts"><span>{beforeDigit}<b>{group.starts}</b>{afterDigit}</span></p> : null}
            <ol start={group.from + 1}>
              {group.entries.map((entry, at) => {
                const idx = group.from + at;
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
                        onClick={onPick(entry, tier.label, hits)}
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
            </Fragment>
            ))}
          </section>
        );
      })}
      <p className="board__note">
        {RESULTS_ONLY ? say("r.checkOfficial") : "Tap a warm number to see when it won before."}
        <small>
          {say(result.tiers.some((t) => !t.ordered) ? "r.formatSorted" : "r.format", { id: result.format.id, v: result.format.version })}
        </small>
      </p>
      {!RESULTS_ONLY && open ? <HitPopup entry={open.entry} tierLabel={open.tierLabel} current={result} hits={open.hits} onClose={close} /> : null}
    </div>
  );
}
