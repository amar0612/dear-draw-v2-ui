import { useRef, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { useApiRuntime } from "../../api/context";
import { useHealth } from "../../api/queries";
import { LANGS, setLang, useLang, useT } from "../../i18n";
import { Sheet } from "../../premium/components/Sheet";
import { usePremium } from "../../premium/store";
import { useSavedNumbers } from "../../saved/store";
import { AlertsControl } from "../AlertsControl";
import { BellArt, GearArt, HomeArt, LanguageArt, MapArt, SavedArt, WalletArt, ShopArt, StatusArt } from "./topArt";
import "./top-menu.css";

function Row({ art, title, text, children }: { art: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <>
      <span className="guide__art">{art}</span>
      <span className="guide__text"><b>{title}</b><span>{text}</span>{children}</span>
    </>
  );
}

/**
 * Phone header: a few places, and a menu that says in words what each one is
 * for. The customer's own pages have their own places: the map and the ledger.
 */
export function TopMenu({ customer = false }: { customer?: boolean }) {
  const t = useT();
  const lang = useLang();
  const { mode } = useApiRuntime();
  const health = useHealth();
  const saved = useSavedNumbers().length;
  const [open, setOpen] = useState(false);
  const bell = useRef<HTMLButtonElement>(null);
  const down = health.data?.status === "unavailable" || health.isError;
  const close = () => setOpen(false);
  // Someone signed in goes back to their own dashboard, not to the sign-in page.
  const { role } = usePremium();
  const mine = role === "seller" ? "/premium/seller" : role === "customer" ? "/premium/explore" : "/premium";
  const status = down ? "down" : mode === "mock" ? "demo" : "ok";

  return (
    <div className={`topbar__end${customer ? " topbar__end--buyer" : ""}`} data-full={customer || undefined}>
      {customer ? (
        <>
          {role === "seller" ? <NavLink to={mine} className="top-link" aria-label={t("nav.sellerDesk")}><ShopArt /><span>{t("top.desk")}</span></NavLink> : <Link to="/" className="top-link"><HomeArt /><span>{t("nav.home")}</span></Link>}
          <NavLink to="/premium/explore" className="top-link" aria-label={t("nav.findTickets")}><MapArt /><span>{t("top.map")}</span></NavLink>
          <NavLink to="/premium/ledger" className="top-link" aria-label={t("nav.ledger")}><WalletArt /><span>{t("top.book")}</span></NavLink>
        </>
      ) : (
      <NavLink to={mine} className="top-link" aria-label={t(role === "seller" ? "nav.sellerDesk" : "shell.premiumLink")}><ShopArt /><span>{t(role === "seller" ? "top.desk" : "top.shops")}</span></NavLink>
      )}
      <NavLink to="/saved" className="top-link" aria-label={saved ? t("nav.savedCount", { n: saved }) : t("nav.saved")}>
        <SavedArt /><span>{t("top.saved")}</span>{saved ? <i>{saved}</i> : null}
      </NavLink>
      <AlertsControl variant="top" buttonRef={bell} />
      <button type="button" className="top-link top-link--menu" aria-haspopup="dialog" data-down={down || undefined} onClick={() => setOpen(true)} data-testid="top-menu">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h10" /></svg>
        <span>{t("top.menu")}</span>
      </button>
      {open ? (
        <Sheet title={t("menu.title")} onClose={close} testId="top-guide">
          <ul className="guide">
            <li className="guide__row">
              <Row art={<LanguageArt />} title={t("lang.button")} text={t("menu.languageText")}>
                <span className="guide__langs" role="group" aria-label={t("lang.title")}>
                  {LANGS.map((l) => <button type="button" key={l.id} lang={l.id} aria-pressed={l.id === lang} onClick={() => setLang(l.id)}>{l.label}</button>)}
                </span>
              </Row>
            </li>
            <li><Link to={mine} className="guide__row" onClick={close}><Row art={<ShopArt />} title={t("menu.shops")} text={t("menu.shopsText")} /></Link></li>
            <li><Link to="/saved" className="guide__row" onClick={close}><Row art={<SavedArt />} title={t("nav.saved")} text={t("menu.savedText")} /></Link></li>
            <li><button type="button" className="guide__row" onClick={() => { close(); bell.current?.click(); }}><Row art={<BellArt />} title={t("menu.alerts")} text={t("menu.alertsText")} /></button></li>
            <li><Link to="/settings" className="guide__row" onClick={close}><Row art={<GearArt />} title={t("set.title")} text={t("set.menuText")} /></Link></li>
            <li className="guide__row guide__row--status" data-status={status}>
              <Row art={<StatusArt />} title={t(status === "down" ? "menu.down" : status === "demo" ? "menu.demo" : "menu.ok")} text={t(status === "down" ? "menu.downText" : status === "demo" ? "menu.demoText" : "menu.okText")} />
            </li>
          </ul>
        </Sheet>
      ) : null}
    </div>
  );
}
