import type { RouteObject } from "react-router";
import { AboutPage } from "../android/AboutPage";
import { AndroidShell } from "../android/AndroidShell";
import { HomeAction } from "../android/HomeAction";
import { DashboardPage } from "../pages/DashboardPage";
import { DefinitionPage } from "../pages/DefinitionPage";
import { DrawPage } from "../pages/DrawPage";
import { HistoryPage } from "../pages/HistoryPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { WebPrivacyPage } from "./WebPrivacyPage";

/** Every page of the results-only website. Shops, tickets and other demo pages are not in it. */
export const webRoutes: RouteObject[] = [
  {
    element: <AndroidShell />,
    children: [
      { index: true, element: <DashboardPage heroAction={<HomeAction />} /> },
      { path: "results/:definitionId", element: <DefinitionPage /> },
      { path: "draws/:drawId", element: <DrawPage /> },
      { path: "history", element: <HistoryPage /> },
      { path: "about", element: <AboutPage /> },
      { path: "privacy", element: <WebPrivacyPage /> },
      { path: "*", element: <NotFoundPage /> }
    ]
  }
];
