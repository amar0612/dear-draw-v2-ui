import { useEffect, useRef, useState, type FormEvent } from "react";
import { auth, type AuthUser } from "../auth/client";
import { confetti, reducedMotion, ripple } from "../lib/fx";
import { emptyForm, fieldChecks, fieldError, missingCount, passwordStrength, statusLine, type FormValues, type Mode } from "../lib/validation";
import { BrandMark } from "./BrandMark";
import { Field } from "./Field";
import { GlassCard } from "./GlassCard";
import { RunawayButton, type CtaState } from "./RunawayButton";
import { Arrow, Google, Lock, Mail, User } from "./icons";

type Phase = "idle" | "out" | "logo" | "in";

const COPY: Record<Mode, { title: [string, string]; sub: string; cta: string }> = {
  signin: { title: ["Welcome", "back"], sub: "Sign in to see your saved tickets and results.", cta: "Sign in" },
  signup: { title: ["Create", "account"], sub: "Save tickets and check them against every draw.", cta: "Create account" },
  reset: { title: ["Reset", "password"], sub: "We'll email you a link to choose a new one.", cta: "Send link" },
};

function MorphLogo() {
  return (
    <div className="morph-logo">
      <span className="ring ring--1" /><span className="ring ring--2" />
      <span className="scan" />
      <span className="morph-mark"><BrandMark size={96} /></span>
    </div>
  );
}

export function AuthCard({ onSignedIn }: { onSignedIn: (u: AuthUser) => void }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [phase, setPhase] = useState<Phase>("idle");
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [tried, setTried] = useState(false);
  const [cta, setCta] = useState<CtaState>("idle");
  const [shake, setShake] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [error, setError] = useState<{ text: string; id: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

  const checks = fieldChecks(mode, values);
  const missing = missingCount(mode, values);
  const ready = missing === 0;
  const total = Object.keys(checks).length;
  const strength = ready ? 0 : missing === 1 ? 0.55 : Math.min(1, 0.7 + 0.1 * (missing - 1));
  const busy = cta !== "idle";
  const set = <K extends keyof FormValues>(k: K) => (v: FormValues[K]) => { setValues(s => ({ ...s, [k]: v })); setError(null); };
  const touch = (k: string) => () => setTouched(t => new Set(t).add(k));
  const errorFor = (k: string) => {
    if (checks[k] || !(tried || (touched.has(k) && values[k as keyof FormValues] !== ""))) return null;
    return fieldError(k, values);
  };
  const shakeFor = (k: string) => (checks[k] ? 0 : shake);

  function switchTo(next: Mode) {
    if (next === mode || phase !== "idle" || busy) return;
    setError(null); setNotice(null); setTried(false); setTouched(new Set());
    const swap = () => { setMode(next); setValues(v => ({ ...emptyForm, email: v.email })); };
    if (reducedMotion()) { swap(); return; }
    setPhase("out");
    later(220, () => setPhase("logo"));
    later(620, swap);
    later(1050, () => setPhase("in"));
    later(1700, () => setPhase("idle"));
  }

  function celebrate(user: AuthUser) {
    setCta("success");
    const b = document.querySelector(".cta")?.getBoundingClientRect();
    later(250, () => confetti(b ? b.left + b.width / 2 : innerWidth / 2, b ? b.top + b.height / 2 : innerHeight / 2));
    later(1300, () => onSignedIn(user));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (!ready) { setShake(s => s + 1); setNudge(n => n + 1); return; }
    setCta("busy"); setError(null); setNotice(null);
    const r = mode === "signin" ? await auth.signIn(values.email, values.password)
      : mode === "signup" ? await auth.signUp(values.name, values.email, values.password)
      : await auth.resetPassword(values.email);
    if (!r.ok) { setCta("idle"); setError({ text: r.error, id: Date.now() }); setShake(s => s + 1); return; }
    if (r.user) { celebrate(r.user); return; }
    setCta("idle");
    setNotice(r.notice);
    if (mode !== "signin") switchTo("signin");
  }

  async function google() {
    if (busy) return;
    setCta("busy"); setError(null);
    const r = await auth.signInWithGoogle();
    if (!r.ok) { setCta("idle"); setError({ text: r.error, id: Date.now() }); }
    else if (r.user) celebrate(r.user);
    else { setCta("idle"); setNotice(r.notice); }
  }

  const c = COPY[mode];
  const pw = passwordStrength(values.password);
  const tabIx = mode === "signup" ? 1 : 0;

  return (
    <GlassCard morphing={phase === "out" || phase === "logo"} overlay={<MorphLogo />} className={`phase-${phase}`}>
      <div className="brand">
        <BrandMark size={22} /><span className="wordmark">Dear Draw</span>
        {auth.demo && <em className="demo-pill" title="No Supabase keys configured: nothing is sent anywhere.">demo</em>}
      </div>

      {mode === "reset" ? (
        <button type="button" className="back" onClick={() => switchTo("signin")} onPointerDown={ripple}>
          <Arrow width={14} height={14} style={{ rotate: "180deg" }} /> Back to sign in
        </button>
      ) : (
        <div className="tabs" role="tablist" aria-label="Account">
          <span className="tabs-pill" style={{ transform: `translateX(${tabIx * 100}%)` }} aria-hidden />
          <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => switchTo("signin")} onPointerDown={ripple}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "signup"} onClick={() => switchTo("signup")} onPointerDown={ripple}>Create account</button>
        </div>
      )}

      <header className="head">
        <h1>{c.title[0]} <span>{c.title[1]}</span></h1>
        <p>{c.sub}</p>
      </header>

      {notice && <p className="banner banner--ok" role="status">{notice}</p>}
      {error && <p className="banner banner--err" role="alert" key={error.id}>{error.text}</p>}

      <form onSubmit={submit} noValidate>
        {mode === "signup" && (
          <Field label="Full name" icon={<User />} value={values.name} onChange={set("name")} onBlur={touch("name")}
            autoComplete="name" valid={checks.name} error={errorFor("name")} shake={shakeFor("name")} />
        )}
        <Field label="Email address" type="email" icon={<Mail />} value={values.email} onChange={set("email")} onBlur={touch("email")}
          autoComplete="email" valid={checks.email} error={errorFor("email")} shake={shakeFor("email")} />
        {mode !== "reset" && (
          <Field label="Password" type="password" icon={<Lock />} value={values.password} onChange={set("password")} onBlur={touch("password")}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            valid={checks.password} error={errorFor("password")} shake={shakeFor("password")}
            aside={mode === "signin" ? <button type="button" className="link" onClick={() => switchTo("reset")}>Forgot password?</button> : undefined}
            below={mode === "signup" && values.password ? (
              <div className={`meter meter--${pw.score}`} aria-live="polite">
                <span className="meter-bars">{[1, 2, 3, 4].map(i => <i key={i} className={i <= pw.score ? "on" : ""} />)}</span>
                <span className="meter-label">{pw.label}</span>
              </div>
            ) : undefined} />
        )}
        {mode === "signup" && (
          <Field label="Confirm password" type="password" icon={<Lock />} value={values.confirm} onChange={set("confirm")} onBlur={touch("confirm")}
            autoComplete="new-password" valid={checks.confirm} error={errorFor("confirm")} shake={shakeFor("confirm")} />
        )}
        {mode === "signup" && (
          <label className={`check${tried && !checks.terms ? " check--err" : ""}`}>
            <input type="checkbox" checked={values.terms} onChange={e => set("terms")(e.target.checked)} />
            <span className="check-box" aria-hidden><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} /></svg></span>
            <span>I agree to the <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a></span>
          </label>
        )}

        <RunawayButton ready={ready} strength={strength} state={cta} nudge={nudge}>
          {c.cta} <Arrow className="cta-arrow" width={15} height={15} />
        </RunawayButton>

        <div className={`status${ready ? " status--ready" : ""}${busy ? " status--busy" : ""}`} aria-live="polite">
          <span className="status-dot" />
          <span key={`${missing}-${cta}`} className="status-text">{cta === "success" ? "You're in!" : statusLine(missing, cta === "busy", mode)}</span>
          <span className="progress" aria-hidden><i style={{ width: `${((total - missing) / total) * 100}%` }} /></span>
          <span className="sr-only"> {total - missing} of {total} complete.</span>
        </div>
      </form>

      {mode !== "reset" && (
        <>
          <div className="divider"><span>or continue with</span></div>
          <button type="button" className="social" onClick={google} onPointerDown={ripple} disabled={busy}>
            <Google className="social-icon" /> Continue with Google
          </button>
        </>
      )}
      <p className="fine"><kbd>Tab</kbd> reaches the button · <kbd>Enter</kbd> always submits</p>
    </GlassCard>
  );
}
