import type { DearDrawApi } from "./client";
import { ApiError, kindForStatus } from "./errors";
import type { ApiErrorBody, DrawDefinitionList, DrawDetail, Health, ResultList, ResultPage } from "./types";

type Query = Record<string, string | number | undefined>;

function isErrorBody(v: unknown): v is ApiErrorBody {
  return typeof v === "object" && v !== null && "error" in v && typeof (v as ApiErrorBody).error?.code === "string";
}

/**
 * HTTP implementation of the contract. It adds no endpoint, parameter or
 * header the contract does not define, and never rewrites cursors.
 */
export function createHttpClient(baseUrl: string, fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)): DearDrawApi {
  const root = baseUrl.replace(/\/+$/, "");

  async function get<T>(path: string, query: Query = {}, signal?: AbortSignal, acceptStatus: number[] = []): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") qs.set(k, String(v));
    const url = `${root}${path}${qs.size ? `?${qs.toString()}` : ""}`;
    let res: Response;
    try {
      res = await fetchImpl(url, { method: "GET", headers: { Accept: "application/json" }, signal });
    } catch (e) {
      if ((e as Error)?.name === "AbortError") throw e;
      throw new ApiError("unavailable", null, null, `network error for ${path}`);
    }
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new ApiError(res.status === 503 ? "unavailable" : "internal", res.status, null, `non-JSON response for ${path}`);
    }
    if (res.ok || acceptStatus.includes(res.status)) return body as T;
    const code = isErrorBody(body) ? body.error.code : null;
    throw new ApiError(kindForStatus(res.status, code), res.status, code, isErrorBody(body) ? body.error.message : `HTTP ${res.status}`);
  }

  return {
    getHealth: (signal) => get<Health>("/v1/health", {}, signal, [503]),
    listDrawDefinitions: (signal) => get<DrawDefinitionList>("/v1/draw-definitions", {}, signal),
    getLatestResults: (query = {}, signal) => get<ResultList>("/v1/results/latest", { ...query }, signal),
    listResults: (query = {}, signal) => get<ResultPage>("/v1/results", { ...query }, signal),
    getDraw: (drawId, signal) => get<DrawDetail>(`/v1/draws/${encodeURIComponent(drawId)}`, {}, signal)
  };
}

/** Used in API mode when no approved host is configured: every call fails closed. */
export function createUnconfiguredClient(): DearDrawApi {
  const fail = (): Promise<never> => Promise.reject(new ApiError("not_configured", null, null, "VITE_API_BASE_URL is not set"));
  return { getHealth: fail, listDrawDefinitions: fail, getLatestResults: fail, listResults: fail, getDraw: fail };
}
