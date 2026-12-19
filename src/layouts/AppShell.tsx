import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet } from "react-router";
import { BrandMark } from "../components/BrandMark";
import { ServiceStatusNotice } from "../features/service-status/ServiceStatusNotice";
import { MockSessionNotice, SyntheticDataBanner } from "../features/synthetic-data/SyntheticDataBanner";
import styles from "./AppShell.module.css";

export interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly Icon: LucideIcon;
  /** Match the path exactly (index routes). */
  readonly end?: boolean;
}

export interface AppShellProps {
  readonly experience: "customer" | "retailer";
  readonly title: string;
  readonly homeTo: string;
  readonly navLabel: string;
  readonly nav: readonly NavItem[];
  readonly headerExtras?: ReactNode;
  /** Defaults to the matched child route. */
  readonly children?: ReactNode;
}

/**
 * One frame for both experiences: header, notices, main content and
 * navigation. Phones get a bottom tab bar, tablets a rail, desktops a
 * sidebar; the routes and items are the same at every size. The Synthetic
 * data banner is rendered here so no page can leave it out.
 */
export function AppShell({ experience, title, homeTo, navLabel, nav, headerExtras, children }: AppShellProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.shell} data-experience={experience}>
      <a className={styles.skip} href="#main">{t("shell.skipToContent")}</a>
      <header className={styles.header}>
        <NavLink to={homeTo} className={styles.brand ?? ""} end>
          <BrandMark size={28} />
          <span>{title}</span>
        </NavLink>
        <div className={styles.extras}>{headerExtras}</div>
      </header>
      <div className={styles.notices}>
        <SyntheticDataBanner />
        <MockSessionNotice />
        <ServiceStatusNotice />
      </div>
      <main id="main" className={styles.main} tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
      <nav className={styles.nav} aria-label={navLabel} data-testid="primary-nav">
        <ul className={styles.navList}>
          {nav.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end ?? false} className={({ isActive }) => (isActive ? `${styles.navLink} ${styles.active}` : styles.navLink)}>
                <Icon size={22} aria-hidden="true" />
                <span className={styles.navLabel}>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
