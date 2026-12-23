import { NavLink } from "react-router";
import { IconLayers, IconLedger, IconMap, IconStore, IconTrophy } from "../../components/icons";

/**
 * The sections of each dashboard, as tabs at the top of its pages. The
 * customer dashboard has Find tickets and My ledger; the seller dashboard
 * has the Desk, its Tickets and Prizes, and the Ledger.
 */
const TABS = {
  customer: [
    { to: "/premium/explore", label: "Find tickets", Icon: IconMap },
    { to: "/premium/ledger", label: "My ledger", Icon: IconLedger }
  ],
  seller: [
    { to: "/premium/seller", label: "Desk", Icon: IconStore },
    { to: "/premium/tickets", label: "Tickets", Icon: IconLayers },
    { to: "/premium/prizes", label: "Prizes", Icon: IconTrophy },
    { to: "/premium/shop-ledger", label: "Ledger", Icon: IconLedger }
  ]
} as const;

export function DashboardTabs({ side }: { side: keyof typeof TABS }) {
  const tabs = TABS[side];
  if (tabs.length < 2) return null;
  return (
    <nav className="dash-tabs" data-many={tabs.length > 3 || undefined} aria-label={side === "customer" ? "Customer dashboard" : "Seller dashboard"}>
      {tabs.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="dash-tabs__link">
          <Icon aria-hidden="true" /> {label}
        </NavLink>
      ))}
    </nav>
  );
}
