import { NavLink } from "react-router";
import { IconLedger, IconMap, IconStore } from "../../components/icons";

/**
 * The sections of each dashboard, as tabs at the top of its pages. The
 * customer dashboard has Find tickets and My ledger; the seller dashboard
 * has the Seller desk and the Shop ledger.
 */
const TABS = {
  customer: [
    { to: "/premium/explore", label: "Find tickets", Icon: IconMap },
    { to: "/premium/ledger", label: "My ledger", Icon: IconLedger }
  ],
  seller: [
    { to: "/premium/seller", label: "Seller desk", Icon: IconStore },
    { to: "/premium/shop-ledger", label: "Shop ledger", Icon: IconLedger }
  ]
} as const;

export function DashboardTabs({ side }: { side: keyof typeof TABS }) {
  const tabs = TABS[side];
  if (tabs.length < 2) return null;
  return (
    <nav className="dash-tabs" aria-label={side === "customer" ? "Customer dashboard" : "Seller dashboard"}>
      {tabs.map(({ to, label, Icon }) => (
        <NavLink key={to} to={to} className="dash-tabs__link">
          <Icon aria-hidden="true" /> {label}
        </NavLink>
      ))}
    </nav>
  );
}
