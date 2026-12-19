import { useEffect, useRef, type ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { IconLedger, IconMap, IconSparkle } from "../../components/icons";
import { premiumStore } from "../store";
import "../../ledger/ledger.css";
import "./customer.css";

/**
 * The customer dashboard: one light sheet with its own top bar (sections
 * and role switch) and a single-line demo notice, around Find tickets and
 * My ledger.
 */
export function CustomerShell({ children }: { children: ReactNode }) {
  return (
    <div className="premium-page cx-page">
      <div className="lx cx">
        <div className="cx-top">
          <nav className="cx-nav" aria-label="Customer dashboard">
            <NavLink to="/premium/explore" className="cx-nav__link"><IconMap aria-hidden="true" /> Find tickets</NavLink>
            <NavLink to="/premium/ledger" className="cx-nav__link"><IconLedger aria-hidden="true" /> My ledger</NavLink>
          </nav>
          <Link to="/premium" className="cx-role" onClick={() => premiumStore().update((s) => ({ ...s, role: null }))}>Switch role</Link>
        </div>
        <p className="cx-demo" role="note">
          <IconSparkle aria-hidden="true" />
          <span><b>Premium demo.</b> Shops, phone numbers, tickets and prices are made up; nothing leaves this phone.</span>
        </p>
        {children}
      </div>
    </div>
  );
}

/** A centred dialog on wide screens, a bottom sheet on phones. */
export function CxSheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="cx-sheet" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cx-sheet__panel" role="dialog" aria-modal="true" aria-label={title} data-testid={testId}>
        <div className="cx-sheet__head">
          <h2>{title}</h2>
          <button type="button" className="lx-btn lx-btn--icon" aria-label="Close" onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
