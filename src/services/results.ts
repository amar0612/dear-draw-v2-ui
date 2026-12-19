/**
 * Results service: the only way features reach result data. History walks
 * keep the same filters on every page and pass cursors back unchanged
 * (backend FRONTEND_INTEGRATION.md rule 6).
 */
import type { HistoryQuery, LatestQuery, PortResult, ResultsPort } from "../adapters/ports";
import type { DrawDefinitionView, DrawView, ResultView } from "../domain/results";

export interface HistoryFilters {
  readonly definitionId?: string | undefined;
  readonly from?: string | undefined;
  readonly to?: string | undefined;
  readonly limit?: number | undefined;
}

export interface HistoryPage {
  readonly filters: HistoryFilters;
  readonly items: readonly ResultView[];
  readonly limit: number;
  readonly nextCursor: string | null;
}

export interface ResultsService {
  latest(query?: LatestQuery, signal?: AbortSignal): Promise<PortResult<readonly ResultView[]>>;
  history(filters?: HistoryFilters, signal?: AbortSignal): Promise<PortResult<HistoryPage>>;
  /** The next page of the same walk, or null when `page` was the last one. */
  nextPage(page: HistoryPage, signal?: AbortSignal): Promise<PortResult<HistoryPage>> | null;
  draw(drawId: string, signal?: AbortSignal): Promise<PortResult<DrawView>>;
  definitions(signal?: AbortSignal): Promise<PortResult<readonly DrawDefinitionView[]>>;
}

export function createResultsService(port: ResultsPort): ResultsService {
  async function page(filters: HistoryFilters, cursor: string | undefined, signal?: AbortSignal): Promise<PortResult<HistoryPage>> {
    const query: HistoryQuery = { ...filters, cursor };
    const res = await port.listResults(query, signal);
    if (!res.ok) return res;
    return { ok: true, value: { filters, items: res.value.items, limit: res.value.limit, nextCursor: res.value.nextCursor } };
  }

  return {
    latest: (query, signal) => port.getLatestResults(query, signal),
    history: (filters = {}, signal) => page({ ...filters }, undefined, signal),
    nextPage: (prev, signal) => (prev.nextCursor === null ? null : page(prev.filters, prev.nextCursor, signal)),
    draw: (drawId, signal) => port.getDraw(drawId, signal),
    definitions: (signal) => port.listDrawDefinitions(signal)
  };
}
