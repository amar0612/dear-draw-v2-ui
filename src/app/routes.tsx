import { SavedPage } from "../pages/SavedPage";
import type { RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { AboutPage } from "../pages/AboutPage";
import { DashboardPage } from "../pages/DashboardPage";
import { DefinitionPage } from "../pages/DefinitionPage";
import { DrawPage } from "../pages/DrawPage";
import { HistoryPage } from "../pages/HistoryPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { NumberPage } from "../pages/NumberPage";
import { InsightsPage } from "../pages/InsightsPage";

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "results/:definitionId", element: <DefinitionPage /> },
      { path: "draws/:drawId", element: <DrawPage /> },
      { path: "history", element: <HistoryPage /> },
      { path: "numbers/:entry", element: <NumberPage /> },
      { path: "insights", element: <InsightsPage /> },
      { path: "saved", element: <SavedPage /> },
      { path: "about", element: <AboutPage /> },
      // Premium demo: loaded only when opened, so the results app stays light.
      { path: "premium", lazy: async () => ({ Component: (await import("../premium/pages/PremiumHome")).PremiumHome }) },
      { path: "premium/explore", lazy: async () => ({ Component: (await import("../premium/pages/ExplorePage")).ExplorePage }) },
      { path: "premium/ledger", lazy: async () => ({ Component: (await import("../pages/LedgerPage")).LedgerPage }) },
      { path: "premium/shop-ledger", lazy: async () => ({ Component: (await import("../premium/pages/ShopLedgerPage")).ShopLedgerPage }) },
      { path: "premium/seller", lazy: async () => ({ Component: (await import("../premium/pages/SellerPage")).SellerPage }) },
      { path: "*", element: <NotFoundPage /> }
    ]
  },
  // Full-screen login screens, outside the app frame. Demo only: not connected to accounts yet.
  { path: "premium/login/customer", lazy: async () => ({ Component: (await import("../premium/auth/LoginPage")).CustomerLogin }) },
  { path: "premium/login/seller", lazy: async () => ({ Component: (await import("../premium/auth/LoginPage")).SellerLogin }) }
];
