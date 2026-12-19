import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ApiProvider } from "../api/context";
import type { DearDrawApi, DataMode } from "../api/client";
import type { ApiRuntime } from "../api/config";
import { routes } from "../app/routes";

export function renderApp(path: string, api: DearDrawApi, mode: DataMode = "mock", extra: Partial<ApiRuntime> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(
    <ApiProvider runtime={{ api, mode, scenario: mode === "mock" ? "default" : null, baseUrl: null, ...extra }}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiProvider>
  );
  return { ...utils, router };
}
