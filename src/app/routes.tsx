import type { RouteObject } from "react-router";
import { CustomerShell } from "../layouts/CustomerShell";
import { RetailerGate } from "../layouts/RetailerGate";
import { AlertsPage } from "../pages/customer/AlertsPage";
import { DiscoverPage } from "../pages/customer/DiscoverPage";
import { InsightsPage } from "../pages/customer/InsightsPage";
import { ProfilePage } from "../pages/customer/ProfilePage";
import { TicketsPage } from "../pages/customer/TicketsPage";
import { NotFoundPage } from "../pages/NotFoundPage";

/**
 * One application, two experiences (docs/ARCHITECTURE.md §5). Customer routes
 * are at the root; Retailer routes live under /retailer and load lazily
 * behind the capability gate. Result deep links (/results/:definitionId,
 * /draws/:drawId) arrive with the results PR.
 */
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <CustomerShell />,
    children: [
      { index: true, element: <DiscoverPage /> },
      { path: "tickets", element: <TicketsPage /> },
      { path: "insights", element: <InsightsPage /> },
      { path: "alerts", element: <AlertsPage /> },
      { path: "profile", element: <ProfilePage /> },
      { path: "*", element: <NotFoundPage /> }
    ]
  },
  { path: "/retailer/*", element: <RetailerGate /> }
];
