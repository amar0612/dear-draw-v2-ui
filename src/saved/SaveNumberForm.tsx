import { useId, useState, type FormEvent } from "react";
import { useApiRuntime } from "../api/context";
import type { DrawDefinition } from "../api/types";
import { SERIES_LETTERS, SERIES_NUMBERS } from "../app/release";
import { chosenDefs, DEFAULT_DURATION, DURATIONS, SAVED_LIMIT, STORE_NAME_MAX, windowEnd, type DrawChoice, type DurationChoice } from "../domain/saved";
import { parseSheetQuery } from "../domain/sheetSearch";
import { IconBookmark, IconStore } from "../components/icons";
import { Reel } from "../components/Reel";
import { savedStore } from "./store";

const systemClock = () => new Date();

/** Splits a prefilled "67Z 98148" into the picker's parts. */
function split(prefill: string): { num: string | null; letter: string | null; digits: string } {
  const q = parseSheetQuery(prefill);
  if (!q) return { num: null, letter: null, digits: "" };
  const m = q.series ? /^(\d{2})([A-Z])$/.exec(q.series) : null;
  const ok = m && m[1] && m[2] && SERIES_NUMBERS.includes(m[1]) && SERIES_LETTERS.includes(m[2]);
  return { num: ok ? m[1] ?? null : null, letter: ok ? m[2] ?? null : null, digits: q.number.slice(-5) };
}

/** Saves a ticket number on this device: optional prefix, 4–5 digits, optional store name. */
export function SaveNumberForm({ defs, count, prefill = "", onSaved }: { defs: DrawDefinition[]; count: number; prefill?: string; onSaved?: (value: string) => void }) {
  const { clock } = useApiRuntime();
  const id = useId();
  const start = split(prefill);
  const [num, setNum] = useState<string | null>(start.num);
  const [letter, setLetter] = useState<string | null>(start.letter);
  const [digits, setDigits] = useState(start.digits);
  const [store, setStore] = useState("");
  const [draws, setDraws] = useState<DrawChoice>("both");
  const [duration, setDuration] = useState<DurationChoice>(DEFAULT_DURATION);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const prefix = num && letter ? `${num}${letter}` : null;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4,5}$/.test(digits)) return setError("Enter the 5-digit ticket number (or its last 4 digits).");
    if ((num === null) !== (letter === null)) return setError("Set both parts of the prefix, or leave both on —.");
    if (count >= SAVED_LIMIT) return setError(`You can keep up to ${SAVED_LIMIT} numbers. Remove one first.`);
    const now = (clock ?? systemClock)();
    const until = windowEnd(now, duration, chosenDefs(defs, draws));
    if (!until) return setError("No upcoming draw is scheduled for that choice.");
    const value = prefix ? `${prefix} ${digits}` : digits;
    const name = store.trim().replace(/\s+/g, " ").slice(0, STORE_NAME_MAX);
    savedStore().add({
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      value, draws, duration, savedAt: now.toISOString(), until: until.toISOString(), notified: [], ...(name ? { store: name } : {})
    });
    setError(null);
    setDone(value);
    setDigits("");
    setStore("");
    onSaved?.(value);
  }

  return (
    <form className="save-form" onSubmit={onSubmit} noValidate data-testid="save-form">
      <fieldset className="save-form__group">
        <legend className="hud-label">Ticket number</legend>
        <div className="ticket">
          <div className="ticket__prefix" role="group" aria-label="Prefix">
            <Reel label="Prefix number" options={SERIES_NUMBERS} value={num} onChange={setNum} testId="reel-number" />
            <Reel label="Prefix letter" options={SERIES_LETTERS} value={letter} onChange={setLetter} testId="reel-letter" />
          </div>
          <label className="visually-hidden" htmlFor={`${id}-d`}>5-digit number</label>
          <input
            id={`${id}-d`}
            className="ticket__digits"
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            placeholder="00000"
            value={digits}
            onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 5))}
            aria-invalid={!!error && !/^\d{4,5}$/.test(digits)}
            data-testid="ticket-digits"
          />
        </div>
        <p className="save-form__preview" aria-live="polite">
          {prefix ? <b>{prefix}</b> : <span className="save-form__noprefix">No prefix</span>} <b>{digits || "·····"}</b>
        </p>
      </fieldset>

      <div className="search__box save-form__store">
        <IconStore className="search__icon" />
        <label className="visually-hidden" htmlFor={`${id}-s`}>Store name (optional)</label>
        <input id={`${id}-s`} className="search__input" autoComplete="off" maxLength={STORE_NAME_MAX} placeholder="Store name (optional), e.g. Lucky Centre" value={store} onChange={(e) => setStore(e.target.value)} />
      </div>

      <fieldset className="save-form__group">
        <legend className="hud-label">Check against</legend>
        <div className="chips">
          {[{ id: "both", label: "Both draws" }, ...defs.map((d) => ({ id: d.id, label: d.name.replace(/^Nagaland /, "") }))].map((o) => (
            <button type="button" key={o.id} className="chip" aria-pressed={draws === o.id} onClick={() => setDraws(o.id)}>{o.label}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="save-form__group">
        <legend className="hud-label">Keep for · up to 48 hours</legend>
        <div className="chips">
          {DURATIONS.map((d) => (
            <button type="button" key={d.id} className="chip" aria-pressed={duration === d.id} onClick={() => setDuration(d.id)}>{d.label}</button>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn--primary save-form__go">
        <IconBookmark aria-hidden="true" /> Save number
      </button>
      {error ? <p className="field__error" role="alert">{error}</p> : null}
      {done && !error ? <p className="alerts__status" role="status">Saved {done}. The countdown has started; it is deleted when it reaches zero.</p> : null}
    </form>
  );
}
