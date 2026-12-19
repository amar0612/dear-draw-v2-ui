import { useTilt } from "../tilt";
import { useNavigate } from "react-router";
import { PageHead } from "../../components/PageHead";
import { IconMap, IconStore } from "../../components/icons";
import { DemoNotice } from "../components/DemoNotice";
import { FREE_RADIUS_KM } from "../geo";
import { premiumStore, RETENTION_DAYS, usePremium, type Role } from "../store";

const PATH: Record<Role, string> = { seller: "/premium/seller", customer: "/premium/explore" };

export function PremiumHome() {
  const tilt = useTilt();
  const { role } = usePremium();
  const navigate = useNavigate();
  const go = (r: Role) => {
    premiumStore().update((s) => ({ ...s, role: r }));
    void navigate(PATH[r]);
  };
  return (
    <div className="premium-page">
      <DemoNotice />
      <PageHead eyebrow="Dear Draw Premium" title="Sign in" lede="Choose how you use Dear Draw. In this demo no account is created: the choice is remembered in this browser." />
      <div className="role-grid">
        <section className={`card hud role-card tilt${role === "customer" ? " is-current" : ""}`} {...tilt}>
          <IconMap className="role-card__icon" aria-hidden="true" />
          <h2 className="card__title">I'm buying tickets</h2>
          <ul className="role-card__list">
            <li>See every lottery shop within {FREE_RADIUS_KM} km of you</li>
            <li>Find which shop has the number you want</li>
            <li>Unlock more zones, or the whole state for a month</li>
            <li>Keep a ledger of your tickets, wins and profit or loss</li>
          </ul>
          <button type="button" className="btn btn--primary btn--block" onClick={() => go("customer")} data-testid="role-customer">
            Continue as customer
          </button>
        </section>
        <section className={`card hud role-card tilt${role === "seller" ? " is-current" : ""}`} {...tilt}>
          <IconStore className="role-card__icon" aria-hidden="true" />
          <h2 className="card__title">I sell tickets</h2>
          <ul className="role-card__list">
            <li>Scan your agency receipt to list your stock</li>
            <li>Share your location and which numbers you have</li>
            <li>Records kept for {RETENTION_DAYS} days</li>
          </ul>
          <button type="button" className="btn btn--primary btn--block" onClick={() => go("seller")} data-testid="role-seller">
            Continue as seller
          </button>
        </section>
      </div>
      <p className="card__meta">Dear Draw does not sell tickets. Customers buy at the shop.</p>
    </div>
  );
}
