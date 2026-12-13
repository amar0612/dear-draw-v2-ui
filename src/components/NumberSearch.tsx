import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { ENTRY_RE, normaliseEntry, numberPath } from "../domain/numberHistory";
import { IconSearch } from "./icons";


/** Looks up where an exact entry has appeared. It does not apply prize rules. */
export function NumberSearch({ initial = "", compact = false }: { initial?: string; compact?: boolean }) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const v = normaliseEntry(value);
    if (!v || !ENTRY_RE.test(v)) {
      setError("Use digits, or a full entry such as 67Z 98148.");
      return;
    }
    setError(null);
    navigate(numberPath(v));
  }

  return (
    <form className={`search${compact ? " search--compact" : ""}`} role="search" onSubmit={onSubmit} noValidate>
      <label className="visually-hidden" htmlFor="number-search">
        Look up a number
      </label>
      <div className="search__box">
        <IconSearch className="search__icon" />
        <input
          id="number-search"
          className="search__input"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={20}
          placeholder="Look up a number, e.g. 4485 or 67Z 98148"
          value={value}
          aria-invalid={!!error}
          aria-describedby={error ? "number-search-error" : undefined}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="btn btn--primary search__go">
          Look up
        </button>
      </div>
      {error ? (
        <p className="field__error" id="number-search-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
