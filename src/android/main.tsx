import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createHashRouter, RouterProvider } from "react-router";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-bengali";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/ibm-plex-mono/700.css";
import "../styles/global.css";
import { ApiProvider } from "../api/context";
import { queryClientConfig } from "../api/queries";
import { onReminderTap } from "./reminders";
import { androidRoutes } from "./routes";
import { createAndroidRuntime } from "./runtime";

const queryClient = new QueryClient(queryClientConfig);
const router = createHashRouter(androidRoutes);

if (Capacitor.isNativePlatform()) {
  onReminderTap((path) => void router.navigate(path));
  // Back closes an open pop-up first, then steps back, and leaves the app from the first screen.
  void NativeApp.addListener("backButton", ({ canGoBack }) => {
    if (document.querySelector("[aria-modal='true']")) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    else if (canGoBack) window.history.back();
    else void NativeApp.exitApp();
  });
}

const container = document.getElementById("root");
if (!container) throw new Error("#root element missing");
createRoot(container).render(
  <StrictMode>
    <ApiProvider runtime={createAndroidRuntime()}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiProvider>
  </StrictMode>
);
