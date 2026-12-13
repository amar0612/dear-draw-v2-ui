import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { reducedMotion } from "../lib/fx";
import { Eye, EyeOff } from "./icons";

interface Props {
  label: string;
  icon: ReactNode;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  autoComplete?: string;
  valid: boolean;
  error?: string | null;
  /** Changes to a new positive number to shake the field. */
  shake?: number;
  aside?: ReactNode;
  below?: ReactNode;
}

export function Field({ label, icon, type = "text", value, onChange, onBlur, autoComplete, valid, error, shake = 0, aside, below }: Props) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [reveal, setReveal] = useState(false);
  const [caps, setCaps] = useState(false);
  const isPassword = type === "password";

  useEffect(() => {
    if (!shake || reducedMotion()) return;
    box.current?.animate(
      [0, -9, 8, -6, 5, -2, 0].map(x => ({ transform: `translateX(${x}px)` })),
      { duration: 420, easing: "ease-out" },
    );
  }, [shake]);

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => { if (isPassword) setCaps(e.getModifierState("CapsLock")); };

  return (
    <div className={`field${value ? " field--filled" : ""}${valid ? " field--valid" : ""}${error ? " field--error" : ""}`}>
      <div className="field-box" ref={box}>
        <span className="field-icon">{icon}</span>
        <input
          id={id}
          type={isPassword && reveal ? "text" : type}
          value={value}
          placeholder=" "
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={e => onChange(e.target.value)}
          onBlur={() => { setCaps(false); onBlur?.(); }}
          onKeyDown={onKey}
          onKeyUp={onKey}
        />
        <label htmlFor={id}>{label}</label>
        {caps && <span className="caps">Caps Lock</span>}
        {isPassword && (
          <button type="button" className={`field-eye${reveal ? " is-on" : ""}`} onClick={() => setReveal(r => !r)}
            aria-label={reveal ? "Hide password" : "Show password"} aria-pressed={reveal}>
            <Eye className="eye-a" /><EyeOff className="eye-b" />
          </button>
        )}
        <span className="field-ok" aria-hidden>
          <svg viewBox="0 0 24 24" width="12" height="12"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} /></svg>
        </span>
      </div>
      {(error || aside) && (
        <div className="field-foot">
          {error ? <p className="field-err" id={`${id}-err`} role="alert" key={error}>{error}</p> : <span />}
          {aside}
        </div>
      )}
      {below}
    </div>
  );
}
