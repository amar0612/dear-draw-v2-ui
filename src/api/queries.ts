import { skipToken, useInfiniteQuery, useQuery, type QueryClientConfig } from "@tanstack/react-query";
import { useApiRuntime } from "./context";
import { isApiError } from "./errors";
import type { ListResultsQuery } from "./types";

export const queryKeys = {
  health: (mode: string) => ["health", mode] as const,
  definitions: (mode: string) => ["definitions", mode] as const,
  latest: (mode: string, definition?: string) => ["latest", mode, definition ?? null] as const,
  draw: (mode: string, drawId: string) => ["draw", mode, drawId] as const,
  results: (mode: string, filters: HistoryFilters, limit: number) => ["results", mode, filters, limit] as const
};

export const queryClientConfig: QueryClientConfig = {
  defaultOptions: {
    queries: {
      // Matches the API's Cache-Control for results (max-age=60).
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failures, error) => {
        if (isApiError(error) && (error.kind === "invalid_parameter" || error.kind === "not_found" || error.kind === "not_configured")) return false;
        return failures < 1;
      }
    }
  }
};

export function useHealth() {
  const { api, mode } = useApiRuntime();
  return useQuery({ queryKey: queryKeys.health(mode), queryFn: ({ signal }) => api.getHealth(signal), refetchInterval: 60_000, staleTime: 30_000 });
}

export function useDefinitions() {
  const { api, mode } = useApiRuntime();
  return useQuery({ queryKey: queryKeys.definitions(mode), queryFn: ({ signal }) => api.listDrawDefinitions(signal), staleTime: 5 * 60_000 });
}

export function useLatestResults(definition?: string) {
  const { api, mode } = useApiRuntime();
  return useQuery({
    queryKey: queryKeys.latest(mode, definition),
    queryFn: ({ signal }) => api.getLatestResults(definition ? { definition } : {}, signal)
  });
}

/**
 * One draw. With `live`, the draw is re-polled every `live` ms while it has
 * no published result yet (pending, or not yet recorded), so the page updates
 * on its own when the result is published. Polling stops once published.
 */
export function useDraw(drawId: string | null, live: number | false = false) {
  const { api, mode } = useApiRuntime();
  return useQuery({
    queryKey: queryKeys.draw(mode, drawId ?? ""),
    queryFn: drawId === null ? skipToken : ({ signal }) => api.getDraw(drawId, signal),
    refetchInterval: (query) => {
      if (!live) return false;
      const state = query.state.data?.draw.state;
      return state === undefined || state === "pending" ? live : false;
    },
    refetchIntervalInBackground: false
  });
}

/** Filters held constant for every page of one walk (FRONTEND_INTEGRATION.md rule 6). */
export interface HistoryFilters {
  definition?: string;
  from?: string;
  to?: string;
}

/**
 * Cursor walk over GET /v1/results. next_cursor is passed back unchanged and
 * the walk stops when it is null. Changing a filter changes the query key and
 * therefore starts a new walk from the first page.
 */
export function useResultsHistory(filters: HistoryFilters, limit = 20, enabled = true) {
  const { api, mode } = useApiRuntime();
  return useInfiniteQuery({
    queryKey: queryKeys.results(mode, filters, limit),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      const q: ListResultsQuery = { limit };
      if (filters.definition) q.definition = filters.definition;
      if (filters.from) q.from = filters.from;
      if (filters.to) q.to = filters.to;
      if (pageParam !== undefined) q.cursor = pageParam;
      return api.listResults(q, signal);
    },
    getNextPageParam: (last) => last.page.next_cursor ?? undefined,
    enabled
  });
}
