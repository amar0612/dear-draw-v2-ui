/**
 * What services need from a data source (docs/API_INTEGRATION.md §2): one
 * method per public API v1 operation. Every adapter validates payloads at
 * the boundary and maps provenance once; services never see wire shapes.
 */
import type { DataOrigin, DrawDefinitionView, DrawView, HealthView, ResultPageView, ResultView } from "../domain/results";

export type PortErrorKind =
  | "invalid_parameter"   // 400, or rejected before sending
  | "not_found"           // 404
  | "service_unavailable" // 503
  | "internal_error"      // 500
  | "unexpected_status"   // any other status
  | "contract_violation"  // body does not match the contract, or a mock fixture is not marked
  | "network"             // request did not complete
  | "timeout"
  | "aborted"
  | "unconfigured";       // API mode without a valid host: never falls back to mock

export interface PortError {
  readonly kind: PortErrorKind;
  /** HTTP status when there was one. */
  readonly status: number | null;
}

export type PortResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: PortError };

export interface LatestQuery {
  readonly definitionId?: string | undefined;
}

export interface HistoryQuery {
  readonly definitionId?: string | undefined;
  readonly from?: string | undefined;
  readonly to?: string | undefined;
  readonly limit?: number | undefined;
  readonly cursor?: string | undefined;
}

export interface ResultsPort {
  /** "none" for the unconfigured adapter, which has no data at all. */
  readonly origin: DataOrigin | "none";
  getHealth(signal?: AbortSignal): Promise<PortResult<HealthView>>;
  listDrawDefinitions(signal?: AbortSignal): Promise<PortResult<readonly DrawDefinitionView[]>>;
  getLatestResults(query?: LatestQuery, signal?: AbortSignal): Promise<PortResult<readonly ResultView[]>>;
  listResults(query?: HistoryQuery, signal?: AbortSignal): Promise<PortResult<ResultPageView>>;
  getDraw(drawId: string, signal?: AbortSignal): Promise<PortResult<DrawView>>;
}

export const failure = (kind: PortErrorKind, status: number | null = null): { ok: false; error: PortError } => ({
  ok: false,
  error: { kind, status }
});
