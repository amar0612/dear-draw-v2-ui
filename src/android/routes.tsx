import type { RouteObject } from "react-router";
import { DashboardPage } from "../pages/DashboardPage";
import { DefinitionPage } from "../pages/DefinitionPage";
import { DrawPage } from "../pages/DrawPage";
import { HistoryPage } from "../pages/HistoryPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { AndroidShell } from "./AndroidShell";
import { HomeAction } from "./HomeAction";
import { AboutPage } from "./AboutPage";
import { PrivacyPage } from "./PrivacyPage";
import { ReminderSettings } from "./ReminderSettings";
import { ReminderSync } from "./ReminderSync";

/** Every screen of the Android app, release 1. Anything not listed here is not in the app. */
export const androidRoutes: RouteObject[] = [
  {
    element: <AndroidShell><ReminderSync /></AndroidShell>,
    children: [
      { index: true, element: <DashboardPage heroAction={<HomeAction />} /> },
      { path: "results/:definitionId", element: <DefinitionPage /> },
      { path: "draws/:drawId", element: <DrawPage /> },
      { path: "history", element: <HistoryPage /> },
      { path: "about", element: <AboutPage><ReminderSettings /></AboutPage> },
      { path: "privacy", element: <PrivacyPage /> },
      { path: "*", element: <NotFoundPage /> }
    ]
  }
];
