import { useId, useState, type FormEvent } from "react";
import { useApiRuntime } from "../api/context";
import type { DrawDefinition } from "../api/types";
import { RELEASE_1_DRAWS, SERIES_LETTERS, SERIES_NUMBERS } from "../app/release";
import { chosenDefs, DEFAULT_DURATION, DURATIONS, SAVED_LIMIT, STORE_NAME_MAX, windowEnd, type DrawChoice, type DurationChoice } from "../domain/saved";
import { parseSheetQuery } from "../domain/sheetSearch";
import { IconLayers, IconMoon, IconStore, IconSun, IconSunset } from "../components/icons";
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

  const tiles = [
    { id: "both", name: "All draws", short: "All", tone: "all", Icon: IconLayers },
    ...defs.map((d) => {
      const known = RELEASE_1_DRAWS.find((x) => x.id === d.id);
      const name = d.name.replace(/^Nagaland /, "");
      return { id: d.id, name, short: known?.short ?? name, tone: known?.icon ?? "moon", Icon: known?.icon === "sun" ? IconSun : known?.icon === "dusk" ? IconSunset : IconMoon };
    })
  ];

  return (
    <form className="save-form" onSubmit={onSubmit} noValidate data-testid="save-form">
      <div className="mine">
        <p className="mine__name">My ticket</p>
        <div className="mine__series" role="group" aria-label="Prefix">
          <Reel label="Prefix number" options={SERIES_NUMBERS} value={num} onChange={setNum} testId="reel-number" />
          <Reel label="Prefix letter" options={SERIES_LETTERS} value={letter} onChange={setLetter} testId="reel-letter" />
        </div>
        <p className="mine__hint">Prefix, if your ticket has one</p>
        <label className="mine__label" htmlFor={`${id}-d`}>5-digit number</label>
        <div className="mine__digits">
          <input
            id={`${id}-d`}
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
        <label className="mine__store">
          <IconStore aria-hidden="true" />
          <span className="visually-hidden">Store name (optional)</span>
          <input autoComplete="off" maxLength={STORE_NAME_MAX} placeholder="Store name (optional)" value={store} onChange={(e) => setStore(e.target.value)} />
        </label>
      </div>

      <fieldset className="pickset">
        <legend>Which draw?</legend>
        <div className="pickset__draws">
          {tiles.map(({ id: d, name, short, tone, Icon }) => (
            <button type="button" key={d} data-tone={tone} aria-label={name} aria-pressed={draws === d} onClick={() => setDraws(d)}><Icon aria-hidden="true" />{short}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="pickset">
        <legend>Keep it for</legend>
        <div className="pickset__time">
          {DURATIONS.map((d) => (
            <button type="button" key={d.id} aria-pressed={duration === d.id} onClick={() => setDuration(d.id)}>{d.label}</button>
          ))}
        </div>
      </fieldset>
      {error ? <p className="save-form__error" role="alert">{error}</p> : null}
      <button type="submit" className="btn btn--primary save-form__go">Save number</button>
      {done && !error ? <p className="save-form__done" role="status">Saved {done}. The countdown has started.</p> : null}
    </form>
  );
}
