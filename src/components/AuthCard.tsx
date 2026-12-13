import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { auth, type AuthUser } from "../auth/client";
import { emptyForm, fieldChecks, fieldError, missingCount, statusLine, type FormValues, type Mode } from "../lib/validation";
import { BrandMark } from "./BrandMark";
import { Field } from "./Field";
import { RunawayButton } from "./RunawayButton";
import { Arrow, Google, Lock, Mail, User } from "./icons";

type Phase = "idle" | "out" | "logo" | "in";

const COPY: Record<Mode, { title: [string, string]; sub: string; cta: string }> = {
  signin: { title: ["Welcome", "back"], sub: "Sign in to see your saved tickets and results.", cta: "Sign in" },
  signup: { title: ["Create", "account"], sub: "Save tickets and check them against every draw.", cta: "Create account" },
  reset: { title: ["Reset", "password"], sub: "We'll email you a link to choose a new one.", cta: "Send link" },
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function AuthCard({ onSignedIn }: { onSignedIn: (u: AuthUser) => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [phase, setPhase] = useState<Phase>("idle");
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  // Let the glass card's height follow its content smoothly.
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const checks = fieldChecks(mode, values);
  const missing = missingCount(mode, values);
  const ready = missing === 0;
  const total = Object.keys(checks).length;
  const strength = ready ? 0 : missing === 1 ? 0.55 : Math.min(1, 0.7 + 0.1 * (missing - 1));
  const set = <K extends keyof FormValues>(k: K) => (v: FormValues[K]) => { setValues(s => ({ ...s, [k]: v })); setError(null); };
  const touch = (k: string) => () => setTouched(t => new Set(t).add(k));
  const errorFor = (k: string) => {
    if (checks[k] || !(tried || (touched.has(k) && (values[k as keyof FormValues] as unknown) !== ""))) return null;
    return fieldError(k, values);
  };

  function switchTo(next: Mode) {
    if (next === mode || phase !== "idle") return;
    setError(null); setNotice(null); setTried(false); setTouched(new Set());
    setValues(v => ({ ...emptyForm, email: v.email }));
    if (reducedMotion()) { setMode(next); return; }
    const q = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    setPhase("out");
    q(260, () => { setMode(next); setPhase("logo"); });
    q(860, () => setPhase("in"));
    q(1300, () => setPhase("idle"));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (!ready) return;
    setBusy(true); setError(null); setNotice(null);
    const r = mode === "signin" ? await auth.signIn(values.email, values.password)
      : mode === "signup" ? await auth.signUp(values.name, values.email, values.password)
      : await auth.resetPassword(values.email);
    setBusy(false);
    if (!r.ok) { setError(r.error); return; }
    if (r.user) { onSignedIn(r.user); return; }
    setNotice(r.notice);
    if (mode !== "signin") switchTo("signin");
  }

  async function google() {
    setBusy(true); setError(null);
    const r = await auth.signInWithGoogle();
    setBusy(false);
    if (!r.ok) setError(r.error);
    else if (r.user) onSignedIn(r.user);
    else setNotice(r.notice);
  }

  const c = COPY[mode];
  return (
    <div className={`glass phase-${phase}`} style={{ height: height ? height + 2 : undefined }}>
      <span className="corner corner--tl" aria-hidden />
      <span className="corner corner--br" aria-hidden />
      <div className="morph-logo" aria-hidden><span className="morph-ring" /><BrandMark size={64} /></div>

      <div className="glass-inner" ref={inner}>
        <div className="brand"><BrandMark size={20} /><span>Dear Draw</span>{auth.demo && <em className="demo-pill" title="No Supabase keys configured: nothing is sent anywhere.">demo</em>}</div>

        <header className="head">
          <h1>{c.title[0]} <span>{c.title[1]}</span></h1>
          <p>{c.sub}</p>
        </header>

        {notice && <p className="banner banner--ok" role="status">{notice}</p>}
        {error && <p className="banner banner--err" role="alert">{error}</p>}

        <form onSubmit={submit} noValidate>
          {mode === "signup" && (
            <Field label="Full name" icon={<User />} value={values.name} onChange={set("name")} onBlur={touch("name")}
              placeholder="Asha Rai" autoComplete="name" valid={checks.name} error={errorFor("name")} />
          )}
          <Field label="Email" type="email" icon={<Mail />} value={values.email} onChange={set("email")} onBlur={touch("email")}
            placeholder="you@example.com" autoComplete="email" valid={checks.email} error={errorFor("email")} />
          {mode !== "reset" && (
            <div className={mode === "signup" ? "pair" : undefined}>
              <Field label="Password" type="password" icon={<Lock />} value={values.password} onChange={set("password")} onBlur={touch("password")}
                placeholder={mode === "signup" ? "8+ characters" : "At least 8 characters"} autoComplete={mode === "signin" ? "current-password" : "new-password"}
                valid={checks.password} error={errorFor("password")}
                aside={mode === "signin" ? <button type="button" className="link" onClick={() => switchTo("reset")}>Forgot?</button> : undefined} />
              {mode === "signup" && (
                <Field label="Confirm" type="password" icon={<Lock />} value={values.confirm} onChange={set("confirm")} onBlur={touch("confirm")}
                  placeholder="Same again" autoComplete="new-password" valid={checks.confirm} error={errorFor("confirm")} />
              )}
            </div>
          )}
          {mode === "signup" && (
            <label className={`check${tried && !checks.terms ? " check--err" : ""}`}>
              <input type="checkbox" checked={values.terms} onChange={e => set("terms")(e.target.checked)} />
              <span className="check-box" aria-hidden />
              <span>I agree to the <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a></span>
            </label>
          )}

          <RunawayButton ready={ready} strength={strength} busy={busy}>
            {c.cta} <Arrow width={15} height={15} />
          </RunawayButton>

          <p className={`status${ready ? " status--ready" : ""}`} aria-live="polite">
            <span className="status-dot" />{statusLine(missing, busy, mode)}
            <span className="sr-only"> {total - missing} of {total} complete.</span>
          </p>
          <p className="keys"><kbd>Tab</kbd> reaches it · <kbd>Enter</kbd> submits</p>
        </form>

        {mode !== "reset" && (
          <>
            <div className="divider"><span>or continue with</span></div>
            <button type="button" className="social" onClick={google} disabled={busy}><Google /> Google</button>
          </>
        )}

        <p className="swap">
          {mode === "signin" && <>New to Dear Draw? <button type="button" className="link" onClick={() => switchTo("signup")}>Create an account</button></>}
          {mode === "signup" && <>Already have an account? <button type="button" className="link" onClick={() => switchTo("signin")}>Sign in</button></>}
          {mode === "reset" && <>Remembered it? <button type="button" className="link" onClick={() => switchTo("signin")}>Back to sign in</button></>}
        </p>
      </div>
    </div>
  );
}
