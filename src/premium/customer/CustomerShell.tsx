import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { MockBanner } from "../../components/layout/MockBanner";
import { useT } from "../../i18n";
import "../../ledger/ledger.css";
import "./customer.css";
import "./bazaar.css";

/** Bunting across the top of the market. Decorative. */
function Bunting() {
  const flags = ["#ff6b4a", "#ffd05c", "#c8f560", "#5fd3e8", "#ff9ec4"];
  return (
    <svg className="bz-bunting" viewBox="0 0 400 34" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M-5 2Q100 26 200 6T405 4" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.500" />
      {Array.from({ length: 17 }, (_, k) => {
        const x = 8 + k * 24;
        const y = x < 200 ? 2 + 15 * Math.sin((x / 200) * Math.PI) + x * 0.02 : 6 - 5 * Math.sin(((x - 200) / 200) * Math.PI);
        return <path key={k} d={`M${x - 7} ${y}h14l-7 15z`} fill={flags[k % flags.length]} style={{ animationDelay: `${(k % 5) * -0.5}s` }} />;
      })}
    </svg>
  );
}

/**
 * The customer side: a market of its own, green and bright, apart from the
 * seller's desk. The header holds its sections; the demo notes stand at the
 * top in one line and in full at the foot.
 */
export function CustomerShell({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <div className="premium-page cx-page">
      <div className="lx cx bz">
        <Bunting />
        <p className="bz-demo" role="note">{t("cx.demoShort")}</p>
        {children}
        <footer className="bz-foot">
          <MockBanner />
          <p className="cx-demo" role="note"><span><b>{t("cx.demoTitle")}</b> {t("cx.demoBody")}</span></p>
          <Link to="/premium" className="cx-role">{t("cx.switchRole")}</Link>
        </footer>
      </div>
    </div>
  );
}

/** A centred dialog on wide screens, a bottom sheet on phones. */
export function CxSheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: ReactNode; testId?: string }) {
  const t = useT();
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
          <button type="button" className="lx-btn lx-btn--icon" aria-label={t("cx.close")} onClick={onClose}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
