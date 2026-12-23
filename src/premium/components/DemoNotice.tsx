import { Link } from "react-router";
import { premiumStore, usePremium } from "../store";
import "./demo-notice.css";

/** Shown on every premium page: what is simulated, and a way to change sides. */
export function DemoNotice() {
  const { role } = usePremium();
  return (
    <aside className="demo-note" role="note">
      <b aria-hidden="true">Demo</b>
      <p><strong>This is a practice version.</strong> Shops, phone numbers, tickets and prices are made up. What you do stays in this browser.</p>
      {role ? (
        <Link to="/premium" onClick={() => premiumStore().update((s) => ({ ...s, role: null }))}>
          Choose buyer or seller again
        </Link>
      ) : null}
    </aside>
  );
}
