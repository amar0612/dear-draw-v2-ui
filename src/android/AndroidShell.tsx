import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { RELEASE_1_DRAWS } from "../app/release";
import { HealthIndicator } from "../components/layout/HealthIndicator";
import { BrandMark, IconGear, IconHistory, IconHome, IconMoon, IconSun, IconSunset } from "../components/icons";
import { useDefinitions } from "../api/queries";
import { translate, useLang, useT, type Key } from "../i18n";
import { syncReminders, useReminders } from "./reminders";
import "./android.css";

const DRAW_ICON = { sun: IconSun, dusk: IconSunset, moon: IconMoon };

function Brand() {
  const t = useT();
  return (
    <Link to="/" className="brand" aria-label={t("shell.home")}>
      <BrandMark className="brand__mark" />
      <span>
        Dear Draw
        <span className="brand__sub">{t("shell.brandSub")}</span>
      </span>
    </Link>
  );
}

/** Frame of the results-only app: five places at the bottom and no bar at the top. Settings opens from the sky card on Home (HomeAction). */
export function AndroidShell() {
  const t = useT();
  const { pathname } = useLocation();
  // Reminders follow the published schedule, the choice in Settings and the language.
  const definitions = useDefinitions().data?.data;
  const reminders = useReminders();
  const lang = useLang();
  useEffect(() => {
    if (definitions) syncReminders(definitions, reminders, new Date(), (key, vars) => translate(lang, key, vars)).catch(() => undefined);
  }, [definitions, reminders, lang]);
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const place = (to: string, label: Key, Icon: typeof IconHome) => ({ to, label: t(label), Icon, end: to === "/" });
  const nav = [
    place("/", "nav.home", IconHome),
    // Draw names stay as printed on the ticket.
    ...RELEASE_1_DRAWS.map((d) => ({ to: `/results/${d.id}`, label: d.short, Icon: DRAW_ICON[d.icon], end: false })),
    place("/history", "nav.history", IconHistory)
  ];

  return (
    <div className="shell shell--bare">
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <a className="skip-link" href="#main">{t("shell.skip")}</a>
      <aside className="sidebar" aria-label="Primary">
        <Brand />
        <nav className="side-nav" aria-label="Main">
          {nav.map(({ to, label, Icon, end }) => <NavLink key={to} to={to} end={end} className="side-nav__link"><Icon /> {label}</NavLink>)}
          <NavLink to="/about" className="side-nav__link"><IconGear /> {t("set.title")}</NavLink>
        </nav>
        <div className="sidebar__foot"><HealthIndicator /></div>
      </aside>
      <div className="status-strip" aria-hidden="true" />
      <main className="main" id="main" ref={mainRef} tabIndex={-1} style={{ outline: "none" }}>
        <div className="main__inner"><Outlet /></div>
      </main>
      <nav className="bottom-nav" aria-label="Main">
        {nav.map(({ to, label, Icon, end }) => <NavLink key={to} to={to} end={end} className="bottom-nav__link"><Icon />{label}</NavLink>)}
      </nav>
    </div>
  );
}
