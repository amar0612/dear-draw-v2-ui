import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { createBrowserRouter, createMemoryRouter, RouterProvider } from "react-router";
import { i18n } from "../i18n";
import { createServices, type Services } from "../services";
import { ServicesProvider } from "../services/react";
import { readAppConfig } from "./config";
import { PreferencesProvider } from "./preferences";
import { routes } from "./routes";

// Development-only gallery. In production builds import.meta.env.DEV is false,
// so this branch and the gallery chunk are removed entirely.
const Gallery = import.meta.env.DEV ? lazy(() => import("../dev/Gallery")) : null;

function servicesFromEnvironment(): Services {
  let storage: Storage | undefined;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = undefined;
  }
  const config = readAppConfig(import.meta.env, window.location.search, storage);
  return createServices(config.runtime, config.session);
}

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // In memory only (docs/API_INTEGRATION.md §6). Interval and focus refetch are the refresh fallback.
      queries: { retry: 1, staleTime: 60_000, refetchOnWindowFocus: true }
    }
  });
}

export interface AppProps {
  /** Tests: inject services instead of reading the environment. */
  readonly services?: Services;
  /** Tests: render at this path with an in-memory router. */
  readonly initialPath?: string;
}

export function App({ services: injected, initialPath }: AppProps = {}) {
  const [services] = useState(() => injected ?? servicesFromEnvironment());
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(() => (initialPath === undefined ? createBrowserRouter(routes) : createMemoryRouter(routes, { initialEntries: [initialPath] })));
  const showGallery = Gallery !== null && initialPath === undefined && window.location.pathname === "/_gallery";
  return (
    <I18nextProvider i18n={i18n}>
      <PreferencesProvider>
        {showGallery ? (
          <Suspense fallback={null}>
            <Gallery />
          </Suspense>
        ) : (
          <QueryClientProvider client={queryClient}>
            <ServicesProvider services={services}>
              <RouterProvider router={router} />
            </ServicesProvider>
          </QueryClientProvider>
        )}
      </PreferencesProvider>
    </I18nextProvider>
  );
}
