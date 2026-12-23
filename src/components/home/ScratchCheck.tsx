import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Link } from "react-router";
import type { Result } from "../../api/types";
import { parseSheetQuery, searchSheet, type SheetHit } from "../../domain/sheetSearch";
import { formatDrawDate } from "../../domain/time";
import { IconChevronRight, IconSparkle } from "../icons";
import { ScratchFoil } from "./ScratchFoil";

interface Outcome {
  typed: string;
  results: Result[];
  hits: { result: Result; hit: SheetHit }[];
  /** 5-digit prizes sharing the 4 digits typed: worth a full check, never a match. */
  longer: { result: Result; hit: SheetHit }[];
}

const drawLabel = (r: Result) => `${r.draw_name.replace(/^Nagaland /, "")}, ${formatDrawDate(r.draw_date, "short")}`;

/**
 * Looks a ticket number up on the latest result of each draw and puts the
 * answer under scratch foil. It compares printed digits only (see
 * searchSheet), says so, and never comments on numbers that were close.
 */
export function ScratchCheck({ results }: { results: Result[] }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = parseSheetQuery(value);
    if (!q || q.number.length > 5) {
      setOutcome(null);
      setError("Type at least the last 4 digits, e.g. 8148, or the full number, e.g. 67Z 98148.");
      return;
    }
    setError(null);
    setOpen(false);
    const typed = q.series ? `${q.series} ${q.number}` : q.number;
    const found = results.map((result) => ({ result, search: searchSheet(result, typed) }));
    setOutcome({
      typed, results,
      hits: found.flatMap(({ result, search }) => (search?.hits ?? []).map((hit) => ({ result, hit }))),
      longer: found.flatMap(({ result, search }) => (search?.related ?? []).filter((h) => h.partial).map((hit) => ({ result, hit })))
    });
  }

  function again() {
    setOutcome(null);
    setOpen(false);
    setValue("");
    input.current?.focus();
  }

  const won = !!outcome?.hits.length;
  return (
    <section className={`scratch${open && won ? " is-hit" : ""}`} aria-labelledby="scratch-title" data-testid="scratch">
      <div className="scratch__head">
        <IconSparkle aria-hidden="true" />
        <div>
          <h2 id="scratch-title">Is your number on it?</h2>
          <p>Type your ticket number, or just its last 4 digits, then scratch to see if it is on the latest {results.length === 1 ? "result" : `${results.length} results`}.</p>
        </div>
      </div>
      <form className="scratch__form" onSubmit={onSubmit} noValidate>
        <label className="visually-hidden" htmlFor="scratch-input">Your ticket number</label>
        <input
          id="scratch-input" ref={input} className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={10} placeholder="67Z 98148"
          value={value} aria-invalid={!!error} aria-describedby={error ? "scratch-error" : undefined}
          onChange={(e) => { setValue(e.target.value); setOutcome(null); setOpen(false); }}
        />
        <button type="submit" className="btn btn--primary">Check</button>
      </form>
      {error ? <p className="field__error" id="scratch-error" role="alert">{error}</p> : null}

      {outcome ? (
        <>
          <div className="scratch__card" key={outcome.typed}>
            <div className="scratch__answer" aria-hidden={!open} inert={!open}>
              <span className="scratch__typed">{outcome.typed}</span>
              {won ? (
                <ul>
                  {outcome.hits.map(({ result, hit }) => (
                    <li key={`${result.draw_id}-${hit.tierIndex}-${hit.entry}`}>
                      <Link to={`/draws/${encodeURIComponent(result.draw_id)}?hl=${outcome.typed.slice(-4)}`}>
                        <b>{hit.tierLabel}</b> {drawLabel(result)} <IconChevronRight aria-hidden="true" />
                        {hit.tierIndex === 0 && hit.series === null ? <small>The digits match. Check the series on your ticket too.</small> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : outcome.longer.length ? null : <p>Not on {outcome.results.length === 1 ? "this result" : "these results"}.</p>}
              {outcome.longer.length ? (
                <p className="scratch__longer">
                  {won ? "Also the" : "The"} last 4 digits of {outcome.longer.map(({ result, hit }) => `${hit.tierLabel} ${hit.entry} (${drawLabel(result)})`).join("; ")}. Type all 5 digits to check {outcome.longer.length === 1 ? "it" : "them"}.
                </p>
              ) : null}
            </div>
            {open ? null : <ScratchFoil onClear={() => setOpen(true)} />}
            {open && won ? <span className="scratch__burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--a": `${i * 20}deg`, "--l": `${70 + (i % 4) * 22}px` } as CSSProperties} />)}</span> : null}
          </div>
          <div className="scratch__foot">
            {open ? <button type="button" className="btn btn--ghost" onClick={again}>Check another</button> : <button type="button" className="btn btn--ghost" onClick={() => setOpen(true)}>Reveal without scratching</button>}
          </div>
        </>
      ) : null}
      <p className="visually-hidden" role="status">
        {open && outcome ? (won ? `${outcome.typed} is on: ${outcome.hits.map(({ result, hit }) => `${hit.tierLabel}, ${drawLabel(result)}`).join("; ")}` : outcome.longer.length ? `${outcome.typed} is not a full match. Type all 5 digits to check the longer prizes.` : `${outcome.typed} is not on the latest results.`) : ""}
      </p>
      <p className="scratch__note">
        Compares {results.map(drawLabel).join(" · ")}. Digits only; prize rules are not applied, so confirm with the official result. Older ticket? <Link to="/history">Pick its date</Link>.
      </p>
    </section>
  );
}
