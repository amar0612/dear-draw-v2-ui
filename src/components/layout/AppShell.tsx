import { NavLink, Outlet, Link, useLocation } from "react-router";
import { useEffect, useRef } from "react";
import { RELEASE_1_DRAWS } from "../../app/release";
import { BrandMark, IconBookmark, IconHistory, IconHome, IconInfo, IconLedger, IconMap, IconMoon, IconPulse, IconStore, IconSun, IconSunset } from "../icons";
import { SavedWatcher } from "../../saved/SavedWatcher";
import { useSavedNumbers } from "../../saved/store";
import { HealthIndicator } from "./HealthIndicator";
import { MockBanner } from "./MockBanner";
import { useApiRuntime } from "../../api/context";
import { useRealtimeSync } from "../../api/realtimeSync";
import { AlertsControl } from "../AlertsControl";
import { LanguageSwitch } from "../LanguageSwitch";
import { useT, type Key } from "../../i18n";

interface NavItem { to: string; label: Key | string; short: Key | string; Icon: typeof IconHome; end: boolean }
/** Labels are translation keys, except the draw names, which stay as printed on the ticket. */
const NAV: NavItem[] = [
  { to: "/", label: "nav.dashboard", short: "nav.home", Icon: IconHome, end: true },
  ...RELEASE_1_DRAWS.map((d) => ({ to: `/results/${d.id}`, label: `Dear ${d.short}`, short: d.short, Icon: d.icon === "sun" ? IconSun : d.icon === "dusk" ? IconSunset : IconMoon, end: false })),
  { to: "/history", label: "nav.history", short: "nav.history", Icon: IconHistory, end: false },
  { to: "/insights", label: "nav.insights", short: "nav.insightsShort", Icon: IconPulse, end: false },
  { to: "/saved", label: "nav.saved", short: "nav.saved", Icon: IconBookmark, end: false },
  { to: "/about", label: "nav.about", short: "nav.about", Icon: IconInfo, end: false }
];
const isKey = (x: string): x is Key => x.includes(".");
/** Dashboard plus one link per draw. */
const RESULTS_LINKS = 1 + RELEASE_1_DRAWS.length;
const PREMIUM_NAV: { to: string; label: Key; Icon: typeof IconMap }[] = [
  { to: "/premium/explore", label: "nav.findTickets", Icon: IconMap },
  { to: "/premium/ledger", label: "nav.ledger", Icon: IconLedger },
  { to: "/premium/seller", label: "nav.sellerDesk", Icon: IconStore }
];
/** The bottom bar has room for five; "How results work" stays reachable from pages that explain states. */
const BOTTOM_NAV = NAV.filter((n) => n.to !== "/about" && n.to !== "/saved");

/** Saved numbers in the top bar on phones, with how many are being watched. */
function SavedLink() {
  const n = useSavedNumbers().length;
  const t = useT();
  return (
    <NavLink to="/saved" className="saved-link" aria-label={n ? t("nav.savedCount", { n }) : t("nav.saved")}>
      <IconBookmark aria-hidden="true" />
      {n ? <span className="saved-link__count">{n}</span> : null}
    </NavLink>
  );
}

function Brand() {
  // Keyed on the location, so the mark is remounted and its intro animation
  // replays every time a page is opened, not only on the first load.
  const location = useLocation();
  const t = useT();
  return (
    <Link to="/" className="brand" aria-label={t("shell.home")}>
      <BrandMark key={location.key} className="brand__mark" />
      <span>
        Dear Draw
        <span className="brand__sub">{t("shell.brandSub")}</span>
      </span>
    </Link>
  );
}

export function AppShell() {
  const { mode } = useApiRuntime();
  const updates = useRealtimeSync();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const t = useT();
  const label = (x: string) => (isKey(x) ? t(x) : x);

  // Move focus to the new page for keyboard and screen reader users.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="shell">
      <div className="aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <a className="skip-link" href="#main">{t("shell.skip")}</a>
      <aside className="sidebar" aria-label="Primary">
        <Brand />
        <nav className="side-nav" aria-label="Main">
          <p className="side-nav__group">{t("shell.groupResults")}</p>
          {NAV.slice(0, RESULTS_LINKS).map(({ to, label: l, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-nav__link">
              <Icon /> {label(l)}
            </NavLink>
          ))}
          <p className="side-nav__group">{t("shell.groupExplore")}</p>
          {NAV.slice(RESULTS_LINKS).map(({ to, label: l, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-nav__link">
              <Icon /> {label(l)}
            </NavLink>
          ))}
          <p className="side-nav__group">
            {t("shell.groupPremium")} <span className="side-nav__tag">{t("shell.demoTag")}</span>
          </p>
          {PREMIUM_NAV.map(({ to, label: l, Icon }) => (
            <NavLink key={to} to={to} className="side-nav__link">
              <Icon /> {t(l)}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__foot">
          <LanguageSwitch variant="side" />
          <AlertsControl variant="side" />
          <HealthIndicator />
          <span>{t("shell.data", { mode: t(mode === "mock" ? "shell.dataMock" : "shell.dataApi") })}</span>
          <span data-testid="update-mode">Updates: {updates === "push" ? "realtime push" : "checked every 30 s"}</span>
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="topbar__end">
          <HealthIndicator />
          <LanguageSwitch />
          <NavLink to="/premium" className="saved-link" aria-label={t("shell.premiumLink")}>
            <IconMap />
          </NavLink>
          <SavedLink />
          <AlertsControl variant="top" />
        </div>
      </header>

      <main className="main" id="main" ref={mainRef} tabIndex={-1} style={{ outline: "none" }}>
        <div className="main__inner">
          <MockBanner />
          <Outlet />
        </div>
      </main>

      <SavedWatcher />

      <nav className="bottom-nav" aria-label="Main">
        {BOTTOM_NAV.map(({ to, short, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="bottom-nav__link">
            <Icon />
            {label(short)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
