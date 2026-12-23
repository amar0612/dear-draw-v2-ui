import { DashboardTabs } from "../components/DashboardTabs";
import "../desk/desk.css";

/** Kept empty until it is decided how calls should work. */
export function CallsPage() {
  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <header className="calls-empty"><h1>Calls</h1><p>Nothing here yet.</p></header>
    </div>
  );
}
