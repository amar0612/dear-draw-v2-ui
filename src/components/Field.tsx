import { useId, useState, type ReactNode } from "react";
import { Check, Eye, EyeOff } from "./icons";

interface Props {
  label: string;
  icon: ReactNode;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: string;
  valid: boolean;
  error?: string | null;
  aside?: ReactNode;
  autoFocus?: boolean;
}

export function Field({ label, icon, type = "text", value, onChange, onBlur, placeholder, autoComplete, valid, error, aside, autoFocus }: Props) {
  const id = useId();
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";
  return (
    <div className={`field${valid ? " field--valid" : ""}${error ? " field--error" : ""}`}>
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className="field-box">
        <span className="field-icon">{icon}</span>
        <input
          id={id}
          type={isPassword && reveal ? "text" : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={e => onChange(e.target.value)}
          onBlur={onBlur}
        />
        {isPassword && (
          <button type="button" className="field-eye" onClick={() => setReveal(r => !r)}
            aria-label={reveal ? "Hide password" : "Show password"} aria-pressed={reveal}>
            {reveal ? <EyeOff /> : <Eye />}
          </button>
        )}
        <span className="field-ok" aria-hidden><Check width={12} height={12} /></span>
      </div>
      {error && <p className="field-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}
