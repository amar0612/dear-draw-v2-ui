import { Fragment, useRef, type CSSProperties, type ReactNode } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import type { Result } from "../api/types";
import { endingPath } from "../domain/numberHistory";
import { RESULTS_ONLY } from "../app/features";
import { useResultText } from "../i18n/format";
import { tierMetals, type Metal } from "../domain/tierStyle";
import { endingKey, warmthOf, type PastHit } from "../domain/warmth";
import { toneOf } from "../app/release";
import { NumberTiles } from "./home/NumberTiles";
import { IconChevronRight, IconCrown } from "./icons";
import { PopupHero } from "./PopupHero";

/** Highlights the matched last four digits inside the entry as published. */
export function MatchedEntry({ entry, ending }: { entry: string; ending: string }) {
  // Find where the last four digits start, skipping any non-digits after them.
  let seen = 0;
  let cut = entry.length;
  for (let i = entry.length - 1; i >= 0; i--) {
    if (/\d/.test(entry.charAt(i))) {
      seen++;
      if (seen === ending.length) { cut = i; break; }
    }
  }
  return (
    <span className="match">
      {entry.slice(0, cut)}
      <mark>{entry.slice(cut)}</mark>
    </span>
  );
}

/** Puts elements into a translated sentence's {placeholders}, wherever the language places them. */
const fill = (text: string, parts: Record<string, ReactNode>) =>
  text.split(/\{(\w+)\}/).map((s, i) => <Fragment key={i}>{i % 2 ? parts[s] : s}</Fragment>);

/**
 * Where this number's last four digits appeared before the current draw.
 * Each row opens that draw's full result sheet with the number highlighted.
 */
export function HitPopup({ entry, tierLabel, current, hits, onClose }: { entry: string; tierLabel: string; current: Result; hits: PastHit[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t: say, tier: name, date: dateOf, time, part } = useResultText();
  const ending = endingKey(entry) ?? entry;
  const w = warmthOf(hits);
  const best = hits.reduce<PastHit | null>((b, h) => (b === null || h.tierIndex < b.tierIndex ? h : b), null);

  useDialogFocus(ref, onClose);

  const shelf = [...hits.reduce((m, h) => {
    const at = m.get(h.tierLabel);
    return m.set(h.tierLabel, { index: h.tierIndex, metal: tierMetals(h.result)[h.tierIndex] ?? "sapphire", count: (at?.count ?? 0) + 1 });
  }, new Map<string, { index: number; metal: Metal; count: number }>())].sort((a, b) => a[1].index - b[1].index);

  return createPortal(
    <div className="popup-scrim" onClick={onClose} data-testid="hit-popup-scrim">
      <div
        className="popup card-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hit-popup-title"
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        data-testid="hit-popup"
      >
        <PopupHero tone={toneOf(current.definition_id) ?? "night"} onClose={onClose}>
          <p>
            <b>{name(tierLabel)}</b>
            {current.draw_name} · {dateOf(current.draw_date, "short")}
          </p>
          <h2 id="hit-popup-title" className={`goldslip-wrap${w.fire ? " is-hot" : ""}`}>
            <span className={`goldslip${entry.length > 5 ? " goldslip--long" : ""}`} style={{ display: "block" }}><NumberTiles value={entry} /></span>
          </h2>
        </PopupHero>

        <div className="card-up__body">
          <p className="popup__summary" data-testid="hit-popup-summary">
            {fill(say(hits.length === 1 ? "r.wonOnce" : "r.wonTimes"), { ending: <strong>{ending}</strong>, n: <strong>{hits.length}</strong> })}
            {best ? (
              <>
                {" "}<span className="nowrap">{fill(say("r.wonHighest"), { prize: <strong>{name(best.tierLabel)}</strong> })}</span>
              </>
            ) : null}
          </p>
          {hits.length > 1 ? (
            <ul className="shelf" aria-label={say("r.wonShelf")}>
              {shelf.map(([label, t], i) => <li key={label} data-metal={t.metal} style={{ "--i": i } as CSSProperties}>{name(label)}<b>×{t.count}</b></li>)}
            </ul>
          ) : null}

          <ol className="stubs">
            {hits.map((h, i) => {
              const [year, , day] = h.result.draw_date.split("-");
              const weekday = part(h.result.draw_date, { weekday: "short" });
              const month = part(h.result.draw_date, { month: "short" });
              return (
                <li key={`${h.result.draw_id}-${h.tierIndex}`} style={{ "--i": i } as CSSProperties}>
                  <Link className={`stub${h.tierIndex === 0 ? " is-first" : ""}`} data-tone={toneOf(h.result.definition_id) ?? "night"} to={`/draws/${encodeURIComponent(h.result.draw_id)}?hl=${ending}`} onClick={onClose} data-testid="hit-popup-row">
                    <span className="stub__date">{weekday} <b>{Number(day)}</b> {month} {year}</span>
                    <span className="stub__main">
                      <strong>{h.tierIndex === 0 ? <IconCrown aria-hidden="true" /> : null}{name(h.tierLabel)}</strong>
                      {h.entry === entry ? null : <MatchedEntry entry={h.entry} ending={ending} />}
                      <small>
                        {h.result.draw_name.replace(/^Nagaland Dear /, "Dear ")}
                        {h.result.scheduled_at ? ` · ${time(h.result.scheduled_at, h.result.time_zone)}` : ""}
                      </small>
                    </span>
                    <IconChevronRight aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="card-up__foot">
          {RESULTS_ONLY ? null : <Link className="btn btn--primary" to={`${endingPath(ending)}&from=${encodeURIComponent(current.draw_id)}`} onClick={onClose}>Full history of {ending}</Link>}
          <p>{say("r.wonNote")}</p>
        </div>
      </div>
    </div>,
    document.body
  );
}
