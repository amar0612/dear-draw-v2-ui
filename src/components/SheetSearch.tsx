import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router";
import type { Result } from "../api/types";
import { endingPath } from "../domain/numberHistory";
import { NEAR_RANGE, searchSheet, type SheetSearch as Found } from "../domain/sheetSearch";
import { endingKey } from "../domain/warmth";
import { useResultText } from "../i18n/format";
import { IconBookmark, IconChevronRight, IconCrown, IconSearch } from "./icons";
import { toneOf } from "../app/release";
import { RESULTS_ONLY } from "../app/features";
import { PopupHero } from "./PopupHero";
import { normaliseSaved } from "../domain/saved";

/** Search button for a published result sheet, and the pop-up it opens. */
export function SheetSearch({ result }: { result: Result }) {
  const { t } = useResultText();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn sheet-search__open" onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="sheet-search-open">
        <IconSearch aria-hidden="true" />
        <span>{t("r.search")}</span>
      </button>
      {open ? <SheetSearchDialog result={result} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SheetSearchDialog({ result, onClose }: { result: Result; onClose: () => void }) {
  const { t, tier, date } = useResultText();
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, setSp] = useSearchParams();

  useDialogFocus(inputRef, onClose);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const r = searchSheet(result, value);
    if (!r) {
      setFound(null);
      setError(t("r.searchError"));
      return;
    }
    setError(null);
    setFound(r);
    inputRef.current?.blur(); // puts the phone keyboard away, so the answer is in view
  }

  /** Close and light the entry up on the sheet. */
  function show(entry: string) {
    const k = endingKey(entry);
    if (k) setSp((sp) => { sp.set("hl", k); return sp; }, { replace: true });
    onClose();
  }

  const [before = "", after = ""] = t("r.notOn").split("{number}");
  const ending = found ? found.number.slice(-4) : null;

  return createPortal(
    <div className="popup-scrim" onClick={onClose}>
      <div className="popup card-up sheet-search" role="dialog" aria-modal="true" aria-labelledby="sheet-search-title" ref={ref} onClick={(e) => e.stopPropagation()} data-testid="sheet-search">
        <PopupHero tone={toneOf(result.definition_id) ?? "night"} slim fixed onClose={onClose}>
          <h2 id="sheet-search-title">{t("r.search")}</h2>
          <p>{result.draw_name} · {date(result.draw_date, "short")}</p>
        </PopupHero>

        <div className="card-up__body sheet-search__body">
        <form className="search search--compact" role="search" onSubmit={onSubmit} noValidate>
          <label className="visually-hidden" htmlFor="sheet-search-input">{t("r.searchFor")}</label>
          <div className="search__box">
            <IconSearch className="search__icon" />
            <input
              id="sheet-search-input"
              ref={inputRef}
              className="search__input"
              autoComplete="off"
              spellCheck={false}
              maxLength={12}
              placeholder={t("r.searchEg")}
              value={value}
              aria-invalid={!!error}
              aria-describedby={error ? "sheet-search-error" : undefined}
              onChange={(e) => setValue(e.target.value)}
            />
            <button type="submit" className="btn btn--primary search__go">{t("r.searchGo")}</button>
          </div>
          {error ? <p className="field__error" id="sheet-search-error" role="alert">{error}</p> : null}
        </form>

        <div aria-live="polite">
          {found && found.hits.length > 0 ? (
            <div className="sheet-search__found" data-testid="sheet-search-hits">
              {found.hits.map((h, i) => (
                <button type="button" key={`${h.entry}-${h.tierIndex}`} className={`hit-badge${h.tierIndex === 0 ? " hit-badge--crown" : ""}`} style={{ "--i": i } as CSSProperties} onClick={() => show(h.entry)}>
                  <span className="hit-badge__seal">
                    {h.tierIndex === 0 ? <IconCrown aria-hidden="true" /> : null}
                    {t("r.hit")}
                  </span>
                  <span className="hit-badge__body">
                    <span className="hit-badge__tier">{tier(h.tierLabel)}</span>
                    <span className="hit-badge__entry">{h.entry}</span>
                    <span className="hit-badge__note">
                      {h.series === null && h.tierIndex === 0 && !found.series ? t("r.hitAddSeries") : t("r.hitMatch")}
                    </span>
                  </span>
                  <IconChevronRight className="popup__go" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}
          {found && found.related.length > 0 ? (
            <p className="sheet-search__related" data-testid="sheet-search-related">
              {t("r.related")}{" "}
              {found.related.map((h, i) => (
                <span key={`${h.entry}-${h.tierIndex}`}>
                  {i ? ", " : ""}
                  {tier(h.tierLabel)} {h.entry}
                  {h.series === "differs" ? ` ${t("r.otherSeries")}` : ""}
                </span>
              ))}
            </p>
          ) : null}
          {found && found.hits.length === 0 ? (
            <div className="sheet-search__miss" data-testid="sheet-search-miss">
              <p className="sheet-search__none">
                {before}<strong>{found.series ? `${found.series} ${found.number}` : found.number}</strong>{after}
              </p>
              {RESULTS_ONLY ? null : found.near.length > 0 ? (
                <>
                  <p className="hud-label">Nearby on this result · within ±{NEAR_RANGE}</p>
                  <ol className="popup__list" data-testid="sheet-search-near">
                    {found.near.map((n, i) => (
                      <li key={`${n.entry}-${n.tierIndex}`}>
                        <button type="button" className="popup__row near-row" style={{ "--i": i } as CSSProperties} onClick={() => show(n.entry)}>
                          <span className="popup__tier heat-chip heat-1">
                            {n.tierIndex === 0 ? <IconCrown className="crown" aria-hidden="true" /> : null}
                            {n.tierLabel}
                          </span>
                          <span className="popup__entry">{n.entry}</span>
                          <span className={`near-row__diff${n.diff > 0 ? " is-up" : " is-down"}`}>{n.diff > 0 ? `+${n.diff}` : `−${Math.abs(n.diff)}`}</span>
                          <IconChevronRight className="popup__go" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="card__meta">No entries within ±{NEAR_RANGE} of it either.</p>
              )}
            </div>
          ) : null}
        </div>

        {!RESULTS_ONLY && found ? (
          <Link className="btn sheet-search__save" to={`/saved?n=${encodeURIComponent(normaliseSaved(value) ?? "")}`} onClick={onClose} data-testid="sheet-search-save">
            <IconBookmark aria-hidden="true" /> Save and check the next results
          </Link>
        ) : null}

        </div>
        <div className="card-up__foot">
          <p>{t("r.searchNote")}</p>
          {!RESULTS_ONLY && ending ? (
            <Link className="section__link" to={`${endingPath(ending)}&from=${encodeURIComponent(result.draw_id)}`} onClick={onClose}>
              Past hits of {ending} <IconChevronRight style={{ width: 14, height: 14, verticalAlign: "-2px" }} />
            </Link>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
