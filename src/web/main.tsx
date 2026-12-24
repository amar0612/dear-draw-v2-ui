import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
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
import { webRoutes } from "./routes";
import { createWebRuntime } from "./runtime";

const container = document.getElementById("root");
if (!container) throw new Error("#root element missing");
createRoot(container).render(
  <StrictMode>
    <ApiProvider runtime={createWebRuntime()}>
      <QueryClientProvider client={new QueryClient(queryClientConfig)}>
        <RouterProvider router={createBrowserRouter(webRoutes)} />
      </QueryClientProvider>
    </ApiProvider>
  </StrictMode>
);
