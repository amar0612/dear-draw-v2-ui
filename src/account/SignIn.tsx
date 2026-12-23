import { useState, type FormEvent, type ReactNode } from "react";
import { IconCheck, IconLock, IconPhone } from "../components/icons";
import { Sheet } from "../premium/components/Sheet";
import { account, say, type Next } from "./client";
import { PRACTICE_CODE } from "./practice";
import { session } from "./session";
import "./account.css";

type Step = "phone" | "code" | "password" | "email" | "email-code" | "new-password";
const MIN = 10;

/** Sign in, or make an account: one question at a time. The same steps open the admin office. */
export function SignIn({ why, onDone, onClose }: { why: string; onDone: () => void; onClose: () => void }) {
  const a = account();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState(() => session().phone?.replace(/^\+91/, "") ?? "");
  const [code, setCode] = useState("");
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState<string | null>(null);
  if (!a) return null;
  const full = `+91${phone}`;
  const purpose = fresh ? "register" : "new_phone";

  const go = (n: Next) => {
    setCode("");
    if (n === "done") return onDone();
    if (n === "register") setFresh(true);
    setStep(n === "password" ? (fresh ? "new-password" : "password") : "email");
  };
  const act = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setBad(null);
    try { await fn(); } catch (e) { setBad(say(e)); } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void act(async () => {
      if (step === "phone") {
        if (!/^[6-9]\d{9}$/.test(phone)) return setBad("Type your 10-digit mobile number.");
        await a.sendCode(full);
        return setStep("code");
      }
      if (step === "code") return go(await a.checkCode(full, code));
      if (step === "password") return go(await a.password(full, pass));
      if (step === "email") { await a.sendEmail(email.trim(), purpose); return setStep("email-code"); }
      if (step === "email-code") return go(await a.checkEmail(email.trim(), code, purpose));
      if (pass.length < MIN) return setBad(`Use at least ${MIN} letters or numbers.`);
      if (pass !== again) return setBad("The two passwords are not the same.");
      await a.finish(pass);
      onDone();
    });
  };

  const passwordBox = (label: string, value: string, set: (x: string) => void, kind: string) => (
    <label className="field"><span className="field__label">{label}</span><input className="input" type={show ? "text" : "password"} autoComplete={kind} maxLength={72} value={value} onChange={(e) => set(e.target.value)} data-testid={kind === "current-password" ? "acc-pass" : undefined} /></label>
  );
  const codeBox = (sent: string) => (
    <>
      <p>{a.practice ? <>Practice: no message is sent. The code is <b>{PRACTICE_CODE}</b>.</> : sent}</p>
      <label className="field"><span className="field__label">6-digit code</span><input className="input acc__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} data-testid="acc-code" /></label>
    </>
  );
  const STEPS: Record<Step, { title: string; button: string; ready: boolean; body: ReactNode }> = {
    phone: { title: "Your mobile number", button: "Send me a code", ready: phone.length === 10, body: <label className="field"><span className="field__label">Mobile number</span><span className="acc__phone"><b>+91</b><input className="input" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} data-testid="acc-phone" /></span></label> },
    code: { title: "Type the code", button: "Next", ready: code.length === 6, body: codeBox(`We sent a message to +91 ${phone}.`) },
    password: { title: "Your password", button: "Sign in", ready: pass.length > 5, body: <>{a.practice ? <p>Practice: any password of 6 letters or more works.</p> : null}{passwordBox("Password", pass, setPass, "current-password")}</> },
    email: { title: fresh ? "Your email address" : "This phone is new", button: "Email me a code", ready: /^\S+@\S+\.\S+$/.test(email.trim()), body: <><p>{fresh ? "It helps you get back in if you lose this phone." : "Type the email address of your account. We check it once for each phone."}</p><label className="field"><span className="field__label">Email address</span><input className="input" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></label></> },
    "email-code": { title: "Check your email", button: "Next", ready: code.length === 6, body: codeBox(`We sent a code to ${email.trim()}.`) },
    "new-password": { title: "Choose a password", button: "Make my account", ready: pass.length > 0 && again.length > 0, body: <><p>At least {MIN} letters or numbers. We can't see it, so remember it.</p>{passwordBox("New password", pass, setPass, "new-password")}{passwordBox("Type it again", again, setAgain, "new-password")}</> }
  };
  const s = STEPS[step];
  const at = step === "phone" ? 0 : step === "code" ? 1 : 2;

  return (
    <Sheet title={s.title} eyebrow={why} onClose={onClose} plain top testId="sign-in">
      <form className="acc" onSubmit={submit} noValidate>
        <ol className="acc__steps" aria-label={`Step ${at + 1} of 3`}>
          {[IconPhone, IconCheck, IconLock].map((Icon, i) => <li key={i} data-on={i <= at || undefined}><Icon aria-hidden="true" /></li>)}
        </ol>
        {s.body}
        {step === "password" || step === "new-password" ? <label className="acc__show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show the password</label> : null}
        {bad ? <p className="acc__bad" role="alert">{bad}</p> : null}
        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !s.ready} data-testid="acc-next">{busy ? "Please wait…" : s.button}</button>
        {step === "code" ? <button type="button" className="acc__link" disabled={busy} onClick={() => { setCode(""); setBad(null); setStep("phone"); }}>Change the number, or send again</button> : null}
      </form>
    </Sheet>
  );
}
