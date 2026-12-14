import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import type { Result } from "../api/types";
import { displayVerification } from "../domain/drawView";
import { endingPath } from "../domain/numberHistory";
import { formatDrawDate, formatTime } from "../domain/time";
import { endingKey, tierWeight, warmthOf, type PastHit, type WarmthLevel } from "../domain/warmth";
import { VerificationBadge } from "./Badges";
import { IconChevronRight, IconClose, IconCrown } from "./icons";
import { Flames } from "./Flames";

export interface PopupOrigin {
  x: number;
  y: number;
}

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
export function HitPopup({ level, entry, tierLabel, current, hits, origin, onClose }: { level: WarmthLevel; entry: string; tierLabel: string; current: Result; hits: PastHit[]; origin: PopupOrigin | null; onClose: () => void }) {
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

  const style = origin ? ({ "--ox": `${origin.x}px`, "--oy": `${origin.y}px` } as CSSProperties) : undefined;

  return createPortal(
    <div className="popup-scrim" onClick={onClose} data-testid="hit-popup-scrim">
      <div
        className="popup hud"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hit-popup-title"
        tabIndex={-1}
        ref={ref}
        style={style}
        onClick={(e) => e.stopPropagation()}
        data-testid="hit-popup"
      >
        <div className="popup__head">
          <div>
            <p className="hud-label">
              {tierLabel} · {current.draw_name} · {formatDrawDate(current.draw_date, "short")}
            </p>
            <h2 className="popup__title" id="hit-popup-title">
              <span className={`heat-chip heat-${level}${w.fire ? " is-fire" : ""}`}>
                {w.fire ? <Flames /> : null}
                <MatchedEntry entry={entry} ending={ending} />
              </span>
            </h2>
          </div>
          <button type="button" className="btn btn--ghost popup__close" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>

        <p className="popup__summary" data-testid="hit-popup-summary">
          Ending <strong>{ending}</strong> appeared <strong>{hits.length}</strong> {hits.length === 1 ? "time" : "times"} before this draw
          {best ? (
            <>
              {" "}· highest: <strong>{best.tierLabel}</strong>
            </>
          ) : null}
          .
        </p>

        <ol className="popup__list">
          {hits.map((h, rowIndex) => {
            const t = h.result.scheduled_at ? formatTime(h.result.scheduled_at, h.result.time_zone) : null;
            const weight = tierWeight(h.tierIndex, h.result.tiers.length);
            return (
              <li key={`${h.result.draw_id}-${h.tierIndex}`}>
                <Link
                  className="popup__row"
                  to={`/draws/${encodeURIComponent(h.result.draw_id)}?hl=${ending}`}
                  onClick={onClose}
                  data-testid="hit-popup-row"
                  style={{ "--i": rowIndex } as CSSProperties}
                >
                  <span className={`popup__tier heat-chip heat-${Math.min(4, Math.round(weight - 1)) || 1}${h.tierIndex === 0 ? " is-fire" : ""}`}>{h.tierIndex === 0 ? <IconCrown className="crown" aria-hidden="true" /> : null}{h.tierLabel}</span>
                  <span className="popup__entry">
                    <MatchedEntry entry={h.entry} ending={ending} />
                  </span>
                  <span className="popup__when">
                    {formatDrawDate(h.result.draw_date)}
                    <span>
                      {h.result.draw_name.replace(/^Nagaland Dear /, "Dear ")}
                      {t ? ` · ${t}` : ""}
                    </span>
                  </span>
                  <VerificationBadge verification={displayVerification(h.result)} compact />
                  <IconChevronRight className="popup__go" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>

        <div className="popup__foot">
          <p>Matched on the last four digits. Past appearances do not change the odds of any future draw.</p>
          <Link className="section__link" to={`${endingPath(ending)}&from=${encodeURIComponent(current.draw_id)}`} onClick={onClose}>
            Full history of {ending} <IconChevronRight style={{ width: 14, height: 14, verticalAlign: "-2px" }} />
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
