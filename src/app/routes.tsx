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
      { path: "*", element: <NotFoundPage /> }
    ]
  }
];
