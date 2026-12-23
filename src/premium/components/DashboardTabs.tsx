import { lazy, Suspense } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { IconCredit, IconLayers, IconLedger, IconMap, IconMessage, IconSheet, IconStore, IconTrophy } from "../../components/icons";
import { waitingForSeller } from "../asks";
import { usePremium } from "../store";
import { useNow } from "../../hooks/useNow";
import { creditItems } from "../../seller/credits";
import { useShopLedger } from "../../seller/store";
import "./numbers.css";

const DrawCall = lazy(async () => ({ default: (await import("../desk/DrawCall")).DrawCall }));

/**
 * The sections of each dashboard, as tabs at the top of its pages. The
 * customer dashboard has Find tickets and My ledger; the seller dashboard
 * follows the work: Desk, Tickets, Today, Prizes, Credit, and the Ledger last.
 */
const TABS = {
  customer: [
    { to: "/premium/explore", label: "Find tickets", Icon: IconMap },
    { to: "/premium/ledger", label: "My ledger", Icon: IconLedger }
  ],
  seller: [
    { to: "/premium/seller", label: "Desk", Icon: IconStore },
    { to: "/premium/tickets", label: "Tickets", Icon: IconLayers },
    { to: "/premium/today", label: "Today", Icon: IconSheet },
    { to: "/premium/prizes", label: "Prizes", Icon: IconTrophy },
    { to: "/premium/credit", label: "Credit", Icon: IconCredit },
    { to: "/premium/shop-ledger", label: "Ledger", Icon: IconLedger }
  ]
} as const;

export function DashboardTabs({ side }: { side: keyof typeof TABS }) {
  return side === "seller" ? <SellerTabs /> : <Tabs side="customer" late={0} />;
}

function SellerTabs() {
  const now = useNow(60_000).getTime();
  const late = creditItems(useShopLedger(), now).filter((x) => x.late).length;
  const asked = waitingForSeller(usePremium().asks, now).length;
  const { pathname } = useLocation();
  return <><Tabs side="seller" late={late} />{asked && pathname !== "/premium/calls" ? <Link to="/premium/calls" className="asked-band"><IconMessage aria-hidden="true" /> {asked === 1 ? "A customer is" : `${asked} customers are`} waiting for your answer</Link> : null}<Suspense fallback={null}><DrawCall now={now} /></Suspense></>;
}

function Tabs({ side, late }: { side: keyof typeof TABS; late: number }) {
  const tabs = TABS[side];
  return (
    <nav className="dash-tabs" data-many={tabs.length > 3 || undefined} aria-label={side === "customer" ? "Customer dashboard" : "Seller dashboard"}>
      {tabs.map(({ to, label, Icon }) => {
        const n = label === "Credit" ? late : 0;
        return (
          <NavLink key={to} to={to} className="dash-tabs__link" data-late={n || undefined} aria-label={n ? `${label}, ${n} to settle` : undefined}>
            <Icon aria-hidden="true" /> {label}{n ? <i aria-hidden="true">{n > 99 ? "99+" : n}</i> : null}
          </NavLink>
        );
      })}
    </nav>
  );
}
