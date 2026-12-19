import type { ErrorCode } from "./types";

/**
 * What went wrong, reduced to what the UI may act on. `message` from the API
 * is safe to log but is not written for end users (FRONTEND_INTEGRATION.md
 * rule 7), so the UI maps `kind` to its own neutral copy.
 */
export type ApiErrorKind =
  | "invalid_parameter" // 400
  | "not_found" // 404
  | "unavailable" // 503, or the network / host could not be reached
  | "internal" // 500, 405, or an unexpected / malformed response
  | "not_configured"; // API mode without an approved host

export class ApiError extends Error {
  override readonly name = "ApiError";
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number | null,
    readonly code: ErrorCode | null,
    logMessage: string
  ) {
    super(logMessage);
  }
}

export function kindForStatus(status: number, code: ErrorCode | null): ApiErrorKind {
  if (status === 400 || code === "invalid_parameter") return "invalid_parameter";
  if (status === 404 || code === "not_found") return "not_found";
  if (status === 503 || code === "service_unavailable") return "unavailable";
  return "internal";
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}
