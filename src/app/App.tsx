import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { createBrowserRouter, createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "./routes";
import { ApiProvider } from "../api/context";
import type { ApiRuntime } from "../api/config";
import { queryClientConfig } from "../api/queries";

export function App({ runtime }: { runtime: ApiRuntime }) {
  const [queryClient] = useState(() => new QueryClient(queryClientConfig));
  // VITE_ROUTER=memory: for hosts that only serve a single page and allow no path routing (the hosted preview).
  const [router] = useState(() => (import.meta.env.VITE_ROUTER === "memory" ? createMemoryRouter(routes) : createBrowserRouter(routes)));
  return (
    <ApiProvider runtime={runtime}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ApiProvider>
  );
}
