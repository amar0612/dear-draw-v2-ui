import type { DrawDefinitionList, DrawDetail, Health, LatestResultsQuery, ListResultsQuery, ResultList, ResultPage } from "./types";

/**
 * The public API, one method per OpenAPI operation (operationId in comments).
 * Components never see a concrete implementation: they receive one through
 * ApiProvider, so the synthetic mock and the HTTP client are interchangeable.
 * Every method rejects with ApiError.
 */
export interface DearDrawApi {
  /** getHealth: GET /v1/health. Resolves for both 200 and 503 (same body shape). */
  getHealth(signal?: AbortSignal): Promise<Health>;
  /** listDrawDefinitions: GET /v1/draw-definitions */
  listDrawDefinitions(signal?: AbortSignal): Promise<DrawDefinitionList>;
  /** getLatestResults: GET /v1/results/latest */
  getLatestResults(query?: LatestResultsQuery, signal?: AbortSignal): Promise<ResultList>;
  /** listResults: GET /v1/results. `cursor` must be a page.next_cursor passed back unchanged. */
  listResults(query?: ListResultsQuery, signal?: AbortSignal): Promise<ResultPage>;
  /** getDraw: GET /v1/draws/{drawId} */
  getDraw(drawId: string, signal?: AbortSignal): Promise<DrawDetail>;
}

export type DataMode = "mock" | "api";
