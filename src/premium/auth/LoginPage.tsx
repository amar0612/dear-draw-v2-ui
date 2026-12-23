import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { BrandMark, IconCamera, IconChevronLeft, IconLock, IconPhone, IconStore } from "../../components/icons";
import { premiumStore, type Role } from "../store";
import { useT, type Key } from "../../i18n";
import { LanguageSwitch } from "../../components/LanguageSwitch";
import "./login.css";

/**
 * Login screens for buyers and sellers. Sign-in is not connected yet: the
 * forms check what was typed, then continue into the demo for that role.
 * Nothing typed here is sent anywhere or saved; passwords never are.
 */

type CopyKey = "title" | "lede" | "id" | "signupTitle" | "signupLede" | "other" | "otherLabel";
const COPY: Record<Role, Record<CopyKey, Key>> = {
  customer: {
    title: "login.customerTitle", lede: "login.customerLede", id: "login.customerId", signupTitle: "login.customerSignupTitle",
    signupLede: "login.customerSignupLede", other: "login.customerOther", otherLabel: "login.customerOtherLink"
  },
  seller: {
    title: "login.sellerTitle", lede: "login.sellerLede", id: "login.sellerId", signupTitle: "login.sellerSignupTitle",
    signupLede: "login.sellerSignupLede", other: "login.sellerOther", otherLabel: "login.sellerOtherLink"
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
  const t = useT();
  const k = COPY[role];
  const c = Object.fromEntries(Object.entries(k).map(([n, v]) => [n, t(v)])) as Record<CopyKey, string>;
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
    if (signup && !name.trim()) return setMsg({ ok: false, text: t(role === "seller" ? "login.errShopName" : "login.errName") });
    if (!user.trim()) return setMsg({ ok: false, text: t("login.errId", { field: c.id.toLowerCase() }) });
    if (pass.length < 6) return setMsg({ ok: false, text: t("login.errShort") });
    if (signup && pass !== pass2) return setMsg({ ok: false, text: t("login.errMatch") });
    enterDemo(t("login.ok"));
  }

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setMsg(null);
    setPass("");
    setPass2("");
  }

  return (
    <div className={`lg lg--${role}`} data-testid={`login-${role}`}>
      <div className="aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <header className="lg-top">
        <Link to="/premium" className="lg-back" aria-label={t("login.back")}><IconChevronLeft /></Link>
        <Link to="/" className="brand" aria-label={t("shell.home")}>
          <BrandMark className="brand__mark" />
          <span>Dear Draw</span>
        </Link>
        <LanguageSwitch />
      </header>

      <main className="lg-main">
        <form className="card lg-card" onSubmit={onSubmit} noValidate aria-labelledby={`${id}-t`}>
          <div className="lg-head">
            <p className="eyebrow lg-role">{role === "seller" ? <><IconStore aria-hidden="true" /> {t("login.seller")}</> : <><UserIcon /> {t("login.buyer")}</>}</p>
            <h1 id={`${id}-t`} className="page-title">{signup ? c.signupTitle : c.title}</h1>
            <p className="lede">{signup ? c.signupLede : c.lede}</p>
          </div>

          {signup ? (
            <div className="lg-field">
              <input className="input" id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder=" " autoComplete={role === "seller" ? "organization" : "name"} maxLength={60} />
              <label htmlFor={`${id}-name`}>{t(role === "seller" ? "login.shopName" : "login.yourName")}</label>
              {role === "seller" ? <IconStore className="lg-field__icon" aria-hidden="true" /> : <span className="lg-field__icon"><UserIcon /></span>}
            </div>
          ) : null}

          <div className="lg-field">
            <input className="input" id={`${id}-user`} value={user} onChange={(e) => setUser(e.target.value)} placeholder=" " autoComplete="username" inputMode={role === "customer" ? "text" : "text"} maxLength={60} data-testid="login-user" />
            <label htmlFor={`${id}-user`}>{c.id}</label>
            {role === "seller" && !signup ? <IconStore className="lg-field__icon" aria-hidden="true" /> : <IconPhone className="lg-field__icon" aria-hidden="true" />}
          </div>

          <div className="lg-field">
            <input className="input" id={`${id}-pass`} type={show ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} placeholder=" " autoComplete={signup ? "new-password" : "current-password"} maxLength={128} data-testid="login-pass" />
            <label htmlFor={`${id}-pass`}>{t("login.password")}</label>
            <button type="button" className="lg-field__btn" aria-label={t(show ? "login.hide" : "login.show")} aria-pressed={show} onClick={() => setShow((s) => !s)}><EyeIcon off={!show} /></button>
          </div>

          {signup ? (
            <div className="lg-field">
              <input className="input" id={`${id}-pass2`} type={show ? "text" : "password"} value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder=" " autoComplete="new-password" maxLength={128} />
              <label htmlFor={`${id}-pass2`}>{t("login.confirm")}</label>
              <IconLock className="lg-field__icon" aria-hidden="true" />
            </div>
          ) : (
            <div className="lg-row">
              <label className="lg-check">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                {t("login.remember")}
              </label>
              <button type="button" className="lg-link" onClick={() => setMsg({ ok: true, text: t("login.forgotMsg") })}>{t("login.forgot")}</button>
            </div>
          )}

          <button type="submit" className="btn btn--primary btn--block" data-testid="login-submit">{t(signup ? (role === "seller" ? "login.registerSubmit" : "login.signupSubmit") : "login.submit")}</button>

          {role === "seller" && !signup ? (
            <button
              type="button" className="btn btn--block"
              onClick={() => setMsg({ ok: true, text: t("login.qrMsg") })}
            >
              <IconCamera aria-hidden="true" /> {t("login.qr")}
            </button>
          ) : null}

          {msg ? <p className={`lg-msg${msg.ok ? "" : " lg-msg--bad"}`} role={msg.ok ? "status" : "alert"} data-testid="login-msg">{msg.text}</p> : null}

          <div className="lg-foot">
            <p>
              {signup ? <>{t("login.haveAccount")} <button type="button" className="lg-link" onClick={() => switchMode("login")}>{t("login.toLogin")}</button></> : <>{t("login.noAccount")} <button type="button" className="lg-link" onClick={() => switchMode("signup")} data-testid="login-signup">{t(role === "seller" ? "login.register" : "login.signup")}</button></>}
            </p>
            <p>{c.other} <Link className="lg-link" to={role === "seller" ? "/premium/login/customer" : "/premium/login/seller"} onClick={() => setMsg(null)}>{c.otherLabel}</Link></p>
            <p className="lg-note">{t("login.note")}</p>
          </div>
        </form>
      </main>
    </div>
  );
}

export const CustomerLogin = () => <LoginPage role="customer" />;
export const SellerLogin = () => <LoginPage role="seller" />;
