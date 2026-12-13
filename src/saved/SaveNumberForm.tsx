import { useId, useState, type FormEvent } from "react";
import { useApiRuntime } from "../api/context";
import type { DrawDefinition } from "../api/types";
import { chosenDefs, DEFAULT_DURATION, DURATIONS, normaliseSaved, SAVED_LIMIT, windowEnd, type DrawChoice, type DurationChoice } from "../domain/saved";
import { IconBookmark } from "../components/icons";
import { savedStore } from "./store";

const systemClock = () => new Date();

/** Saves a number on this device for a chosen window and draws. */
export function SaveNumberForm({ defs, count, initial = "", prefill = "", onSaved, compact = false }: { defs: DrawDefinition[]; count: number; initial?: string; prefill?: string; onSaved?: (value: string) => void; compact?: boolean }) {
  const { clock } = useApiRuntime();
  const id = useId();
  const [value, setValue] = useState(initial || prefill);
  const [draws, setDraws] = useState<DrawChoice>("both");
  const [duration, setDuration] = useState<DurationChoice>(DEFAULT_DURATION);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const v = normaliseSaved(value);
    if (!v) return setError("Type 4 to 6 digits, with or without the series, e.g. 8148 or 67Z 98148.");
    if (count >= SAVED_LIMIT) return setError(`You can keep up to ${SAVED_LIMIT} numbers. Remove one first.`);
    const now = (clock ?? systemClock)();
    const until = windowEnd(now, duration, chosenDefs(defs, draws));
    if (!until) return setError("No upcoming draw is scheduled for that choice.");
    savedStore().add({ id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, value: v, draws, duration, savedAt: now.toISOString(), until: until.toISOString(), notified: [] });
    setError(null);
    setDone(v);
    if (!initial) setValue("");
    onSaved?.(v);
  }

  return (
    <form className={`save-form${compact ? " save-form--compact" : ""}`} onSubmit={onSubmit} noValidate data-testid="save-form">
      {!initial ? (
        <div className="search__box">
          <IconBookmark className="search__icon" />
          <label className="visually-hidden" htmlFor={`${id}-n`}>Number to save</label>
          <input id={`${id}-n`} className="search__input" autoComplete="off" spellCheck={false} maxLength={12} placeholder="Number to watch, e.g. 8148 or 67Z 98148" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} />
        </div>
      ) : null}
      <fieldset className="save-form__group">
        <legend className="hud-label">Check against</legend>
        <div className="chips">
          {[{ id: "both", label: "Both draws" }, ...defs.map((d) => ({ id: d.id, label: d.name.replace(/^Nagaland /, "") }))].map((o) => (
            <button type="button" key={o.id} className="chip" aria-pressed={draws === o.id} onClick={() => setDraws(o.id)}>{o.label}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="save-form__group">
        <legend className="hud-label">Keep for</legend>
        <div className="chips">
          {DURATIONS.map((d) => (
            <button type="button" key={d.id} className="chip" aria-pressed={duration === d.id} onClick={() => setDuration(d.id)}>{d.label}{d.id === DEFAULT_DURATION ? " ·  default" : ""}</button>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn--primary save-form__go">
        <IconBookmark aria-hidden="true" /> {initial ? `Save ${normaliseSaved(initial) ?? initial}` : "Save number"}
      </button>
      {error ? <p className="field__error" role="alert">{error}</p> : null}
      {done && !error ? <p className="alerts__status" role="status">Saved {done}. It is checked against every result in that time, then deleted.</p> : null}
    </form>
  );
}
