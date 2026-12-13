export type Mode = "signin" | "signup" | "reset";

export interface FormValues {
  name: string;
  email: string;
  password: string;
  confirm: string;
  terms: boolean;
}

export const emptyForm: FormValues = { name: "", email: "", password: "", confirm: "", terms: false };

export const MIN_PASSWORD = 8;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmail = (v: string) => EMAIL.test(v.trim());

/** Per-field validity for the fields the given mode asks for. */
export function fieldChecks(mode: Mode, v: FormValues): Record<string, boolean> {
  switch (mode) {
    case "signin":
      return { email: isEmail(v.email), password: v.password.length >= MIN_PASSWORD };
    case "signup":
      return {
        name: v.name.trim().length >= 2 && v.name.trim().length <= 80,
        email: isEmail(v.email),
        password: v.password.length >= MIN_PASSWORD,
        confirm: v.confirm.length > 0 && v.confirm === v.password,
        terms: v.terms,
      };
    case "reset":
      return { email: isEmail(v.email) };
  }
}

export const missingCount = (mode: Mode, v: FormValues) =>
  Object.values(fieldChecks(mode, v)).filter(ok => !ok).length;

export function fieldError(field: string, v: FormValues): string | null {
  switch (field) {
    case "name": return "Tell us what to call you (2–80 characters).";
    case "email": return "That doesn't look like an email address.";
    case "password": return `Use at least ${MIN_PASSWORD} characters.`;
    case "confirm": return v.confirm ? "Passwords don't match." : "Type the password again.";
    case "terms": return "Please accept the terms to continue.";
    default: return null;
  }
}

/** The line under the button: how far the person is from a button that holds still. */
export function statusLine(missing: number, busy: boolean, mode: Mode): string {
  if (busy) return mode === "signin" ? "Signing you in…" : mode === "signup" ? "Creating your account…" : "Sending the link…";
  if (missing === 0) return "Locked in. Go on then.";
  if (missing === 1) return "One to go — it is slowing down.";
  const words = ["", "", "Two", "Three", "Four", "Five"];
  return `${words[missing] ?? missing} fields to fill before it stands still.`;
}

/** Rough password strength for the meter: 0 (empty) … 4 (strong). */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (!pw) return { score: 0, label: "" };
  let s = 0;
  if (pw.length >= MIN_PASSWORD) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  if (pw.length < MIN_PASSWORD) s = Math.min(s, 1);
  const score = Math.max(1, s) as 1 | 2 | 3 | 4;
  return { score, label: ["", "Weak", "Okay", "Good", "Strong"][score] };
}
