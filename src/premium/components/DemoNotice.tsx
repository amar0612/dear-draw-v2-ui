import { Link } from "react-router";
import { IconSparkle } from "../../components/icons";
import { premiumStore, usePremium } from "../store";

/** Shown on every premium page: what is simulated, and which side you are on. */
export function DemoNotice() {
  const { role } = usePremium();
  return (
    <div className="premium-notice" role="note">
      <IconSparkle aria-hidden="true" />
      <p>
        <strong>Premium demo.</strong> No account, payment or real shop: every shop, phone number, ticket and price here is made up, and what you do is stored only in this browser.
      </p>
      {role ? (
        <Link to="/premium" className="chip" onClick={() => premiumStore().update((s) => ({ ...s, role: null }))}>
          Switch role
        </Link>
      ) : null}
    </div>
  );
}
