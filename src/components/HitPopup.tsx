import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import type { Result } from "../api/types";
import { endingPath } from "../domain/numberHistory";
import { formatDrawDate, formatTime } from "../domain/time";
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

/**
 * Where this number's last four digits appeared before the current draw.
 * Each row opens that draw's full result sheet with the number highlighted.
 */
export function HitPopup({ entry, tierLabel, current, hits, onClose }: { entry: string; tierLabel: string; current: Result; hits: PastHit[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const ending = endingKey(entry) ?? entry;
  const w = warmthOf(hits);
  const best = hits.reduce<PastHit | null>((b, h) => (b === null || h.tierIndex < b.tierIndex ? h : b), null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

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
            <b>{tierLabel}</b>
            {current.draw_name} · {formatDrawDate(current.draw_date, "short")}
          </p>
          <h2 id="hit-popup-title" className={`goldslip-wrap${w.fire ? " is-hot" : ""}`}>
            <span className={`goldslip${entry.length > 5 ? " goldslip--long" : ""}`} style={{ display: "block" }}><NumberTiles value={entry} /></span>
          </h2>
        </PopupHero>

        <div className="card-up__body">
          <p className="popup__summary" data-testid="hit-popup-summary">
            Ending <strong>{ending}</strong> appeared <strong>{hits.length}</strong> {hits.length === 1 ? "time" : "times"} before this draw
            {best ? (
              <>
                {" "}<span className="nowrap">· highest: <strong>{best.tierLabel}</strong></span>
              </>
            ) : null}
          </p>
          {hits.length > 1 ? (
            <ul className="shelf" aria-label="Past wins by prize">
              {shelf.map(([label, t], i) => <li key={label} data-metal={t.metal} style={{ "--i": i } as CSSProperties}>{label}<b>×{t.count}</b></li>)}
            </ul>
          ) : null}

          <ol className="stubs">
            {hits.map((h, i) => {
              const [weekday, day, year] = formatDrawDate(h.result.draw_date).split(", ");
              const [date, month] = (day ?? "").split(" ");
              return (
                <li key={`${h.result.draw_id}-${h.tierIndex}`} style={{ "--i": i } as CSSProperties}>
                  <Link className={`stub${h.tierIndex === 0 ? " is-first" : ""}`} data-tone={toneOf(h.result.definition_id) ?? "night"} to={`/draws/${encodeURIComponent(h.result.draw_id)}?hl=${ending}`} onClick={onClose} data-testid="hit-popup-row">
                    <span className="stub__date">{weekday} <b>{date}</b> {month} {year}</span>
                    <span className="stub__main">
                      <strong>{h.tierIndex === 0 ? <IconCrown aria-hidden="true" /> : null}{h.tierLabel}</strong>
                      {h.entry === entry ? null : <MatchedEntry entry={h.entry} ending={ending} />}
                      <small>
                        {h.result.draw_name.replace(/^Nagaland Dear /, "Dear ")}
                        {h.result.scheduled_at ? ` · ${formatTime(h.result.scheduled_at, h.result.time_zone)}` : ""}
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
          <Link className="btn btn--primary" to={`${endingPath(ending)}&from=${encodeURIComponent(current.draw_id)}`} onClick={onClose}>Full history of {ending}</Link>
          <p>Matched on the last four digits. Past wins do not change any future draw.</p>
        </div>
      </div>
    </div>,
    document.body
  );
}
