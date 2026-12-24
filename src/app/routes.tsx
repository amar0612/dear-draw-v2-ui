import { SavedPage } from "../pages/SavedPage";
import { Navigate, type RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { DashboardPage } from "../pages/DashboardPage";
import { DefinitionPage } from "../pages/DefinitionPage";
import { DrawPage } from "../pages/DrawPage";
import { HistoryPage } from "../pages/HistoryPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { PrivacyPage } from "../pages/PrivacyPage";
import { SettingsPage } from "../pages/SettingsPage";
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
      // Premium demo: loaded only when opened, so the results app stays light.
      { path: "premium", lazy: async () => ({ Component: (await import("../premium/pages/PremiumHome")).PremiumHome }) },
      // Login is a popup on that page; these addresses open it.
      { path: "premium/login/customer", element: <Navigate to="/premium?login=customer" replace /> },
      { path: "premium/login/seller", element: <Navigate to="/premium?login=seller" replace /> },
      { path: "premium/explore", lazy: async () => ({ Component: (await import("../premium/pages/ExplorePage")).ExplorePage }) },
      { path: "premium/ledger", lazy: async () => ({ Component: (await import("../pages/LedgerPage")).LedgerPage }) },
      { path: "premium/shop-ledger/:desk?", lazy: async () => ({ Component: (await import("../premium/pages/ShopLedgerPage")).ShopLedgerPage }) },
      { path: "premium/tickets", lazy: async () => ({ Component: (await import("../premium/pages/TicketsPage")).TicketsPage }) },
      { path: "premium/today", lazy: async () => ({ Component: (await import("../premium/pages/TodayPage")).TodayPage }) },
      { path: "premium/credit", lazy: async () => ({ Component: (await import("../premium/pages/CreditPage")).CreditPage }) },
      { path: "premium/calls", lazy: async () => ({ Component: (await import("../premium/pages/CallsPage")).CallsPage }) },
      { path: "premium/prizes", lazy: async () => ({ Component: (await import("../premium/pages/PrizesPage")).PrizesPage }) },
      { path: "premium/on-hold", lazy: async () => ({ Component: (await import("../premium/pages/OnHoldPage")).OnHoldPage }) },
      // The admin side has its own login, apart from the shops: Settings, Regulation, Administration.
      { path: "settings/administration", lazy: async () => ({ Component: (await import("../premium/pages/AdminPage")).AdminPage }) },
      { path: "settings/:part?", element: <SettingsPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "premium/admin", element: <Navigate to="/settings/administration" replace /> },
      { path: "premium/seller", lazy: async () => ({ Component: (await import("../premium/pages/SellerPage")).SellerPage }) },
      { path: "*", element: <NotFoundPage /> }
    ]
  }
];
