import { useBlocker } from "react-router";
import { premiumStore } from "../store";
import { closeShop } from "../shopOpen";
import { useT } from "../../i18n";
import { Sheet } from "./Sheet";
import "./sign-out.css";

const DASHBOARD = /^\/premium\/(seller|tickets|today|prizes|credit|on-hold|shop-ledger|explore|ledger)/;

/** Leaving a dashboard for Home or the sign-in page, by a button or the phone's Back, signs the person out. It asks first. */
export function SignOutGuard() {
  const t = useT();
  const leave = useBlocker(({ currentLocation: a, nextLocation: b }) => !!premiumStore().get().role && DASHBOARD.test(a.pathname) && (b.pathname === "/" || b.pathname === "/premium"));
  if (leave.state !== "blocked") return null;
  const seller = premiumStore().get().role === "seller";
  const out = () => {
    closeShop();
    premiumStore().update((s) => ({ ...s, role: null }));
    leave.proceed();
  };
  return (
    <Sheet title={t("out.title")} onClose={leave.reset} testId="sign-out">
      <div className="sign-out">
        <svg viewBox="0 0 120 84" aria-hidden="true"><path d="M30 80V8h44v72" fill="#3a1d10" stroke="#ebcd8a" strokeWidth="3" /><path d="M30 8l30 10v66l-30-4z" fill="#8d2335" stroke="#ebcd8a" strokeWidth="3" strokeLinejoin="round" /><circle cx="53" cy="48" r="3" fill="#ffe3a1" /><path className="sign-out__arrow" d="M80 46h26m-9-9 9 9-9 9" fill="none" stroke="#ffe3a1" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <p>{t(seller ? "out.seller" : "out.buyer")}</p>
        <button type="button" className="btn btn--primary btn--block" onClick={leave.reset} data-testid="stay">{t("out.stay")}</button>
        <button type="button" className="btn btn--block" onClick={out} data-testid="sign-out-yes">{t("out.yes")}</button>
      </div>
    </Sheet>
  );
}
