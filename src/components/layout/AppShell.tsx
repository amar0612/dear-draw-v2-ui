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

const NAV = [
  { to: "/", label: "Dashboard", short: "Home", Icon: IconHome, end: true },
  ...RELEASE_1_DRAWS.map((d) => ({ to: `/results/${d.id}`, label: `Dear ${d.short}`, short: d.short, Icon: d.icon === "sun" ? IconSun : d.icon === "dusk" ? IconSunset : IconMoon, end: false })),
  { to: "/history", label: "History", short: "History", Icon: IconHistory, end: false },
  { to: "/insights", label: "Number insights", short: "Insights", Icon: IconPulse, end: false },
  { to: "/saved", label: "Saved numbers", short: "Saved", Icon: IconBookmark, end: false },
  { to: "/ledger", label: "My ledger", short: "Ledger", Icon: IconLedger, end: false },
  { to: "/about", label: "How results work", short: "About", Icon: IconInfo, end: false }
];
/** Dashboard plus one link per draw. */
const RESULTS_LINKS = 1 + RELEASE_1_DRAWS.length;
const PREMIUM_NAV = [
  { to: "/premium/explore", label: "Find tickets", Icon: IconMap },
  { to: "/premium/seller", label: "Seller desk", Icon: IconStore }
];
/** The bottom bar has room for five; "How results work" stays reachable from pages that explain states. */
const BOTTOM_NAV = NAV.filter((n) => n.to !== "/about" && n.to !== "/saved" && n.to !== "/ledger");

/** Saved numbers in the top bar on phones, with how many are being watched. */
function SavedLink() {
  const n = useSavedNumbers().length;
  return (
    <NavLink to="/saved" className="saved-link" aria-label={`Saved numbers${n ? `, ${n} watched` : ""}`}>
      <IconBookmark aria-hidden="true" />
      {n ? <span className="saved-link__count">{n}</span> : null}
    </NavLink>
  );
}

function Brand() {
  // Keyed on the location, so the mark is remounted and its intro animation
  // replays every time a page is opened, not only on the first load.
  const location = useLocation();
  return (
    <Link to="/" className="brand" aria-label="Dear Draw, home">
      <BrandMark key={location.key} className="brand__mark" />
      <span>
        Dear Draw
        <span className="brand__sub">Nagaland results</span>
      </span>
    </Link>
  );
}

export function AppShell() {
  const { mode } = useApiRuntime();
  const updates = useRealtimeSync();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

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
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="sidebar" aria-label="Primary">
        <Brand />
        <nav className="side-nav" aria-label="Main">
          <p className="side-nav__group">Results</p>
          {NAV.slice(0, RESULTS_LINKS).map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-nav__link">
              <Icon /> {label}
            </NavLink>
          ))}
          <p className="side-nav__group">Explore</p>
          {NAV.slice(RESULTS_LINKS).map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="side-nav__link">
              <Icon /> {label}
            </NavLink>
          ))}
          <p className="side-nav__group">
            Premium <span className="side-nav__tag">demo</span>
          </p>
          {PREMIUM_NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className="side-nav__link">
              <Icon /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__foot">
          <AlertsControl variant="side" />
          <HealthIndicator />
          <span>Data: {mode === "mock" ? "synthetic mock" : "public API v1"}</span>
          <span data-testid="update-mode">Updates: {updates === "push" ? "realtime push" : "checked every 30 s"}</span>
        </div>
      </aside>

      <header className="topbar">
        <Brand />
        <div className="topbar__end">
          <HealthIndicator />
          <NavLink to="/premium" className="saved-link" aria-label="Premium: find tickets near you (demo)">
            <IconMap />
          </NavLink>
          <NavLink to="/ledger" className="saved-link" aria-label="My ledger">
            <IconLedger />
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
            {short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
