import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { BrandMark, IconCamera, IconCheck, IconClose, IconLock, IconPhone, IconStore } from "../../components/icons";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { greetSeller } from "../desk/drawSeen";
import { cleanName } from "../desk/shopName";
import { premiumStore, type Role } from "../store";
import { useT, type Key } from "../../i18n";
import "./login.css";

/**
 * Login popup for buyers and sellers, drawn as a ticket: a printed face on
 * top, a tear line, and the form as the stub. Sign-in is not connected yet:
 * the form checks what was typed, then continues into the demo for that role.
 * Nothing typed here is sent anywhere. Only a new shop's name is kept, on this
 * phone, to put on its board; passwords never are.
 */

type CopyKey = "title" | "lede" | "id" | "signupTitle" | "signupLede";
const COPY: Record<Role, Record<CopyKey, Key>> = {
  customer: { title: "login.customerTitle", lede: "login.customerLede", id: "login.customerId", signupTitle: "login.customerSignupTitle", signupLede: "login.customerSignupLede" },
  seller: { title: "login.sellerTitle", lede: "login.sellerLede", id: "login.sellerId", signupTitle: "login.sellerSignupTitle", signupLede: "login.sellerSignupLede" }
};

const PATH: Record<Role, string> = { customer: "/premium/explore", seller: "/premium/seller" };
const MIN_PASS = 6;
const WHEELS = 5;
/** What each number wheel carries, top to bottom. It rests on the star until a digit is typed. */
const FACES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "★"];
const REST = FACES.length - 1;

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

/** Five number wheels showing the last digits of the phone number or shop ID as it is typed. */
function Wheels({ text }: { text: string }) {
  const digits = text.replace(/\D/g, "").slice(-WHEELS).padStart(WHEELS, "★");
  return (
    <div className="lt-wheels" aria-hidden="true">
      {[...digits].map((d, i) => (
        <span key={i} className="lt-wheel">
          <span className="lt-wheel__strip" style={{ "--at": d === "★" ? REST : Number(d), "--i": i } as CSSProperties}>
            {FACES.map((f) => <i key={f}>{f}</i>)}
          </span>
        </span>
      ))}
    </div>
  );
}

const Confetti = () => (
  <span className="lt-confetti" aria-hidden="true">
    {Array.from({ length: 22 }, (_, i) => (
      <i key={i} style={{ "--x": `${Math.round(Math.cos(i * 2.4) * (90 + (i % 5) * 26))}px`, "--y": `${Math.round(Math.sin(i * 2.4) * (70 + (i % 4) * 30)) - 40}px`, "--r": `${i * 67}deg` } as CSSProperties} />
    ))}
  </span>
);

export function LoginTicket({ role, onRole, onClose }: { role: Role; onRole: (r: Role) => void; onClose: () => void }) {
  const t = useT();
  const k = COPY[role];
  const id = useId();
  const navigate = useNavigate();
  const [signup, setSignup] = useState(false);
  const [user, setUser] = useState("");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [done, setDone] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const stub = useRef<HTMLFormElement>(null);
  // Closes once only: closing can go back a page, and a second press must not go back twice.
  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    onClose();
  }, [onClose]);
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; }, [close]);

  // While open: keyboard focus stays in the popup, the page behind does not scroll, Escape closes.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const page = document.getElementById("root");
    const html = document.documentElement;
    const overflow = html.style.overflow;
    page?.setAttribute("inert", "");
    html.style.overflow = "hidden";
    dialog.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      page?.removeAttribute("inert");
      html.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  // The ticket tears, then the demo opens. Closing the popup first cancels it.
  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => void navigate(PATH[role], { replace: true }), 1700);
    return () => window.clearTimeout(timer);
  }, [done, navigate, role]);

  function fail(text: string) {
    setMsg({ ok: false, text });
    haptic(HAPTIC_TAP);
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      stub.current?.animate?.([0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 360, easing: "ease-out" });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (done) return;
    if (signup && !name.trim()) return fail(t(role === "seller" ? "login.errShopName" : "login.errName"));
    if (!user.trim()) return fail(t("login.errId", { field: t(k.id).toLowerCase() }));
    if (pass.length < MIN_PASS) return fail(t("login.errShort"));
    if (signup && pass !== pass2) return fail(t("login.errMatch"));
    setPass("");
    setPass2("");
    setMsg({ ok: true, text: t("login.ok") });
    const shop = signup && role === "seller" ? cleanName(name) : "";
    premiumStore().update((s) => ({ ...s, role, seller: shop && !s.seller.name.trim() ? { ...s.seller, name: shop } : s.seller }));
    if (role === "seller") greetSeller();
    haptic(HAPTIC_SOLD);
    setDone(true);
    dialog.current?.parentElement?.scrollTo?.({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setMsg(null);
    setPass("");
    setPass2("");
  }

  const holder = signup ? name.trim() : "";

  return createPortal(
    <div className="lt-scrim" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div
        className={`lt lt--${role}${done ? " is-done" : ""}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`}
        tabIndex={-1} ref={dialog} data-testid={`login-${role}`}
      >
        <header className="lt-face">
          <div className="lt-face__top">
            <span className="lt-brand" aria-hidden="true"><BrandMark /> Dear Draw</span>
            <button type="button" className="lt-close" onClick={close} aria-label={t("cx.close")}><IconClose aria-hidden="true" /></button>
          </div>
          <h2 id={`${id}-t`}>{t(signup ? k.signupTitle : k.title)}</h2>
          <p className={`lt-holder${holder ? " is-named" : ""}`}>{holder || t(signup ? k.signupLede : k.lede)}</p>
          <div className="lt-print">
            <Wheels text={user} />
            <span className="lt-barcode" aria-hidden="true" />
          </div>
          {done ? <span className="lt-stamp" aria-hidden="true"><IconCheck /></span> : null}
        </header>
        {done ? <Confetti /> : null}

        <form className="lt-stub" onSubmit={onSubmit} noValidate aria-labelledby={`${id}-t`} ref={stub}>
          <div className="lt-roles">
            {(["customer", "seller"] as const).map((r) => (
              <button key={r} type="button" aria-pressed={r === role} disabled={done} onClick={() => { if (r !== role) { reset(); onRole(r); } }} data-testid={`login-as-${r}`}>
                {r === "seller" ? <IconStore aria-hidden="true" /> : <UserIcon />} {t(r === "seller" ? "login.seller" : "login.buyer")}
              </button>
            ))}
          </div>

          {signup ? (
            <div className="lt-field">
              <input className="input" id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder=" " autoComplete={role === "seller" ? "organization" : "name"} maxLength={60} />
              <label htmlFor={`${id}-name`}>{t(role === "seller" ? "login.shopName" : "login.yourName")}</label>
              <span className="lt-field__icon">{role === "seller" ? <IconStore aria-hidden="true" /> : <UserIcon />}</span>
            </div>
          ) : null}

          <div className="lt-field">
            <input className="input" id={`${id}-user`} value={user} onChange={(e) => setUser(e.target.value)} placeholder=" " autoComplete="username" maxLength={60} data-testid="login-user" />
            <label htmlFor={`${id}-user`}>{t(k.id)}</label>
            <span className="lt-field__icon"><IconPhone aria-hidden="true" /></span>
          </div>

          <div className="lt-field">
            <input className="input" id={`${id}-pass`} type={show ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} placeholder=" " autoComplete={signup ? "new-password" : "current-password"} maxLength={128} data-testid="login-pass" />
            <label htmlFor={`${id}-pass`}>{t("login.password")}</label>
            <button type="button" className="lt-field__btn" aria-label={t(show ? "login.hide" : "login.show")} aria-pressed={show} onClick={() => setShow((s) => !s)}><EyeIcon off={!show} /></button>
          </div>
          {/* One hole is punched per character until the password is long enough. */}
          <div className="lt-punch" aria-hidden="true">
            {Array.from({ length: MIN_PASS }, (_, i) => <i key={i} className={done || pass.length > i ? "is-punched" : undefined} />)}
          </div>

          {signup ? (
            <div className="lt-field">
              <input className="input" id={`${id}-pass2`} type={show ? "text" : "password"} value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder=" " autoComplete="new-password" maxLength={128} />
              <label htmlFor={`${id}-pass2`}>{t("login.confirm")}</label>
              <span className="lt-field__icon"><IconLock aria-hidden="true" /></span>
            </div>
          ) : (
            <div className="lt-row">
              <label className="lt-check">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                {t("login.remember")}
              </label>
              <button type="button" className="lt-link" onClick={() => setMsg({ ok: true, text: t("login.forgotMsg") })}>{t("login.forgot")}</button>
            </div>
          )}

          {msg ? <p className={`lt-msg${msg.ok ? "" : " lt-msg--bad"}`} role={msg.ok ? "status" : "alert"} data-testid="login-msg">{msg.text}</p> : null}

          <button type="submit" className="btn btn--primary btn--block" disabled={done} data-testid="login-submit">{t(signup ? (role === "seller" ? "login.registerSubmit" : "login.signupSubmit") : "login.submit")}</button>

          {role === "seller" && !signup ? (
            <button type="button" className="btn btn--block" disabled={done} onClick={() => setMsg({ ok: true, text: t("login.qrMsg") })}>
              <IconCamera aria-hidden="true" /> {t("login.qr")}
            </button>
          ) : null}

          <p className="lt-switch">
            {t(signup ? "login.haveAccount" : "login.noAccount")}{" "}
            <button type="button" className="lt-link" disabled={done} onClick={() => { reset(); setSignup((s) => !s); }} data-testid="login-signup">
              {t(signup ? "login.toLogin" : role === "seller" ? "login.register" : "login.signup")}
            </button>
          </p>
          <p className="lt-note">{t("login.note")}</p>
        </form>
      </div>
    </div>,
    document.body
  );
}
