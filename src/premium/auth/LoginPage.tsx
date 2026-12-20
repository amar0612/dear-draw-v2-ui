import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { BrandMark, IconCamera, IconChevronLeft, IconLock, IconPhone, IconStore } from "../../components/icons";
import { premiumStore, type Role } from "../store";
import { Scene } from "./Scene";
import "./login.css";

/**
 * Login screens for buyers and sellers. Sign-in is not connected yet: the
 * forms check what was typed, then continue into the demo for that role.
 * Nothing typed here is sent anywhere or saved; passwords never are.
 */

const COPY: Record<Role, {
  title: string; lede: string; id: string; idHint: string; signupTitle: string; signupLede: string; other: string; otherLabel: string;
}> = {
  customer: {
    title: "Login",
    lede: "Welcome back. Log in to see your tickets and wins.",
    id: "Phone number or user name",
    idHint: "98765 43210",
    signupTitle: "Create account",
    signupLede: "Keep your ledger and get win alerts on any phone.",
    other: "Sell tickets?",
    otherLabel: "Seller login"
  },
  seller: {
    title: "Seller login",
    lede: "Welcome back. Log in to run your shop desk.",
    id: "Shop ID or phone number",
    idHint: "DD-1024",
    signupTitle: "Register your shop",
    signupLede: "List your stock and let buyers nearby find you.",
    other: "Buying tickets?",
    otherLabel: "Customer login"
  }
};

const PATH: Record<Role, string> = { customer: "/premium/explore", seller: "/premium/seller" };

const EyeIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off ? <path d="M4 4l16 16" /> : null}
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);

export function LoginPage({ role }: { role: Role }) {
  const c = COPY[role];
  const id = useId();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [user, setUser] = useState("");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const signup = mode === "signup";

  function enterDemo(text: string) {
    setPass("");
    setPass2("");
    setMsg({ ok: true, text });
    premiumStore().update((s) => ({ ...s, role }));
    window.setTimeout(() => void navigate(PATH[role]), 1200);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (signup && !name.trim()) return setMsg({ ok: false, text: role === "seller" ? "Enter your shop name." : "Enter your name." });
    if (!user.trim()) return setMsg({ ok: false, text: `Enter your ${c.id.toLowerCase()}.` });
    if (pass.length < 6) return setMsg({ ok: false, text: "Password needs at least 6 characters." });
    if (signup && pass !== pass2) return setMsg({ ok: false, text: "The two passwords don't match." });
    enterDemo("Accounts are not connected yet, so nothing was checked or saved. Opening the demo…");
  }

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setMsg(null);
    setPass("");
    setPass2("");
  }

  return (
    <div className={`lg lg--${role}`} data-testid={`login-${role}`}>
      <Scene variant={role} />
      <header className="lg-top">
        <Link to="/premium" className="lg-back" aria-label="Back"><IconChevronLeft /></Link>
        <span className="lg-brand"><BrandMark className="lg-brand__mark" /> Dear Draw</span>
        <span className="lg-role">{role === "seller" ? <><IconStore aria-hidden="true" /> Seller</> : <><UserIcon /> Buyer</>}</span>
      </header>

      <main className="lg-main">
        <form className="lg-card" onSubmit={onSubmit} noValidate aria-labelledby={`${id}-t`}>
          <h1 id={`${id}-t`}>{signup ? c.signupTitle : c.title}</h1>
          <p className="lg-lede">{signup ? c.signupLede : c.lede}</p>

          {signup ? (
            <div className="lg-field">
              <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder=" " autoComplete={role === "seller" ? "organization" : "name"} maxLength={60} />
              <label htmlFor={`${id}-name`}>{role === "seller" ? "Shop name" : "Your name"}</label>
              {role === "seller" ? <IconStore className="lg-field__icon" aria-hidden="true" /> : <span className="lg-field__icon"><UserIcon /></span>}
            </div>
          ) : null}

          <div className="lg-field">
            <input id={`${id}-user`} value={user} onChange={(e) => setUser(e.target.value)} placeholder=" " autoComplete="username" inputMode={role === "customer" ? "text" : "text"} maxLength={60} data-testid="login-user" />
            <label htmlFor={`${id}-user`}>{c.id}</label>
            {role === "seller" && !signup ? <IconStore className="lg-field__icon" aria-hidden="true" /> : <IconPhone className="lg-field__icon" aria-hidden="true" />}
          </div>

          <div className="lg-field">
            <input id={`${id}-pass`} type={show ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} placeholder=" " autoComplete={signup ? "new-password" : "current-password"} maxLength={128} data-testid="login-pass" />
            <label htmlFor={`${id}-pass`}>Password</label>
            <button type="button" className="lg-field__btn" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow((s) => !s)}><EyeIcon off={!show} /></button>
          </div>

          {signup ? (
            <div className="lg-field">
              <input id={`${id}-pass2`} type={show ? "text" : "password"} value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder=" " autoComplete="new-password" maxLength={128} />
              <label htmlFor={`${id}-pass2`}>Confirm password</label>
              <IconLock className="lg-field__icon" aria-hidden="true" />
            </div>
          ) : (
            <div className="lg-row">
              <label className="lg-check">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                <span aria-hidden="true" /> Remember me
              </label>
              <button type="button" className="lg-link" onClick={() => setMsg({ ok: true, text: "Password reset arrives with accounts. For now, any password opens the demo." })}>Forgot password?</button>
            </div>
          )}

          <button type="submit" className="lg-submit" data-testid="login-submit">{signup ? (role === "seller" ? "Register shop" : "Sign up") : "Login"}</button>

          {role === "seller" && !signup ? (
            <button
              type="button" className="lg-alt"
              onClick={() => setMsg({ ok: true, text: "Scan the desk QR from your shop's main phone. This arrives with seller accounts; in the demo, log in instead." })}
            >
              <IconCamera aria-hidden="true" /> Open a shop desk with QR
            </button>
          ) : null}

          {msg ? <p className={`lg-msg${msg.ok ? "" : " lg-msg--bad"}`} role={msg.ok ? "status" : "alert"} data-testid="login-msg">{msg.text}</p> : null}

          <p className="lg-switch">
            {signup ? <>Already have an account? <button type="button" onClick={() => switchMode("login")}>Login</button></> : <>Don't have an account? <button type="button" onClick={() => switchMode("signup")} data-testid="login-signup">{role === "seller" ? "Register" : "Sign up"}</button></>}
          </p>
          <p className="lg-switch lg-switch--other">{c.other} <Link to={role === "seller" ? "/premium/login/customer" : "/premium/login/seller"} onClick={() => setMsg(null)}>{c.otherLabel}</Link></p>
          <p className="lg-note">Demo: sign-in isn't connected yet. Nothing you type is sent or saved.</p>
        </form>
      </main>
    </div>
  );
}

export const CustomerLogin = () => <LoginPage role="customer" />;
export const SellerLogin = () => <LoginPage role="seller" />;
