import type { RouteObject } from "react-router";
import { DashboardPage } from "../pages/DashboardPage";
import { DefinitionPage } from "../pages/DefinitionPage";
import { DrawPage } from "../pages/DrawPage";
import { HistoryPage } from "../pages/HistoryPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { AndroidShell } from "./AndroidShell";
import { AboutPage } from "./AboutPage";
import { PrivacyPage } from "./PrivacyPage";

/** Every screen of the Android app, release 1. Anything not listed here is not in the app. */
export const androidRoutes: RouteObject[] = [
  {
    element: <AndroidShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "results/:definitionId", element: <DefinitionPage /> },
      { path: "draws/:drawId", element: <DrawPage /> },
      { path: "history", element: <HistoryPage /> },
      { path: "about", element: <AboutPage /> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "*", element: <NotFoundPage /> }
    ]
  }
];
