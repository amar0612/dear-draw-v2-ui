import { NavLink, Outlet, Link, useLocation } from "react-router";
import { useEffect, useRef } from "react";
import { RELEASE_1_DRAWS } from "../../app/release";
import { BrandMark, IconBookmark, IconGear, IconHistory, IconHome, IconLedger, IconMap, IconMoon, IconPulse, IconStore, IconSun, IconSunset } from "../icons";
import { SavedWatcher } from "../../saved/SavedWatcher";
import { HealthIndicator } from "./HealthIndicator";
import { MockBanner } from "./MockBanner";
import { useShopOpen } from "../../premium/shopOpen";
import { SignOutGuard } from "../../premium/components/SignOutGuard";
import { SellerMenu } from "./SellerMenu";
import { TopMenu } from "./TopMenu";
import { useApiRuntime } from "../../api/context";
import { useRealtimeSync } from "../../api/realtimeSync";
import { AlertsControl } from "../AlertsControl";
import { LanguageSwitch } from "../LanguageSwitch";
import { useT, type Key } from "../../i18n";
import { startVisitors } from "../../visitors/visitors";

interface NavItem { to: string; label: Key | string; short: Key | string; Icon: typeof IconHome; end: boolean }
/** Labels are translation keys, except the draw names, which stay as printed on the ticket. */
const NAV: NavItem[] = [
  { to: "/", label: "nav.dashboard", short: "nav.home", Icon: IconHome, end: true },
  ...RELEASE_1_DRAWS.map((d) => ({ to: `/results/${d.id}`, label: `Dear ${d.short}`, short: d.short, Icon: d.icon === "sun" ? IconSun : d.icon === "dusk" ? IconSunset : IconMoon, end: false })),
  { to: "/history", label: "nav.history", short: "nav.history", Icon: IconHistory, end: false },
  { to: "/insights", label: "nav.insights", short: "nav.insightsShort", Icon: IconPulse, end: false },
  { to: "/saved", label: "nav.saved", short: "nav.saved", Icon: IconBookmark, end: false }
];
const isSellerPage = (path: string) => /^\/premium\/(seller|tickets|today|prizes|credit|calls|on-hold|shop-ledger)/.test(path);
const isCustomerPage = (path: string) => /^\/premium\/(explore|ledger)/.test(path);
const isKey = (x: string): x is Key => x.includes(".");
/** Dashboard plus one link per draw. */
const RESULTS_LINKS = 1 + RELEASE_1_DRAWS.length;
const PREMIUM_NAV: { to: string; label: Key; Icon: typeof IconMap }[] = [
  { to: "/premium/explore", label: "nav.findTickets", Icon: IconMap },
  { to: "/premium/ledger", label: "nav.ledger", Icon: IconLedger },
  { to: "/premium/seller", label: "nav.sellerDesk", Icon: IconStore }
];
/** Saved numbers live in the top bar on phones. */
const BOTTOM_NAV = NAV.filter((n) => n.to !== "/saved");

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
  useShopOpen();
  useEffect(() => startVisitors(), []);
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
          <NavLink to="/settings" className="side-nav__link"><IconGear /> {t("set.title")}</NavLink>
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
        {isSellerPage(location.pathname) ? <SellerMenu path={location.pathname} /> : <TopMenu customer={isCustomerPage(location.pathname)} />}
      </header>

      <main className="main" id="main" ref={mainRef} tabIndex={-1} style={{ outline: "none" }}>
        <div className="main__inner">
          {/* The ledger and the customer pages place it themselves. */}
          {location.pathname.startsWith("/premium/shop-ledger") || isCustomerPage(location.pathname) ? null : <MockBanner />}
          <Outlet />
        </div>
      </main>

      <SavedWatcher />
      <SignOutGuard />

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
