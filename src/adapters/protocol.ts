/**
 * Shared by HttpAdapter and MockAdapter: building request paths from typed
 * queries (validated against the contract before anything is sent) and
 * decoding a status + body into a mapped result. Both adapters go through
 * exactly the same validation and mapping.
 */
import type * as z from "zod/mini";
import { v1 } from "../../contracts/schemas";
import type { DataOrigin } from "../domain/results";
import { failure, type HistoryQuery, type LatestQuery, type PortErrorKind, type PortResult } from "./ports";
import { mapDefinitions, mapDraw, mapHealth, mapPage, mapResult } from "./mapping";

export type BuiltPath = { ok: true; path: string } | { ok: false; error: { kind: "invalid_parameter"; status: null } };

const invalid = { ok: false, error: { kind: "invalid_parameter", status: null } } as const;

export const paths = {
  health: (): BuiltPath => ({ ok: true, path: "/v1/health" }),
  definitions: (): BuiltPath => ({ ok: true, path: "/v1/draw-definitions" }),
  latest(q: LatestQuery = {}): BuiltPath {
    const params = new URLSearchParams();
    if (q.definitionId !== undefined) {
      if (!v1.DefinitionParam.safeParse(q.definitionId).success) return invalid;
      params.set("definition", q.definitionId);
    }
    return { ok: true, path: withQuery("/v1/results/latest", params) };
  },
  history(q: HistoryQuery = {}): BuiltPath {
    const params = new URLSearchParams();
    const checks: [string, string | number | undefined, z.ZodMiniType][] = [
      ["definition", q.definitionId, v1.DefinitionParam],
      ["from", q.from, v1.DateParam],
      ["to", q.to, v1.DateParam],
      ["limit", q.limit, v1.LimitParam],
      ["cursor", q.cursor, v1.CursorParam]
    ];
    for (const [name, value, schema] of checks) {
      if (value === undefined) continue;
      if (!schema.safeParse(value).success) return invalid;
      params.set(name, String(value));
    }
    return { ok: true, path: withQuery("/v1/results", params) };
  },
  draw(drawId: string): BuiltPath {
    // The pattern admits only [a-z0-9-:] and digits, so the id is safe in a path as is.
    if (!v1.DrawIdParam.safeParse(drawId).success) return invalid;
    return { ok: true, path: `/v1/draws/${drawId}` };
  }
};

function withQuery(path: string, params: URLSearchParams): string {
  const q = params.toString();
  return q ? `${path}?${q}` : path;
}

const ERROR_KIND: Readonly<Record<number, PortErrorKind>> = {
  400: "invalid_parameter",
  404: "not_found",
  500: "internal_error",
  503: "service_unavailable"
};

/** Non-success statuses: the kind follows the status code; the body's message is never shown to users. */
function errorFor(status: number): { ok: false; error: { kind: PortErrorKind; status: number } } {
  const kind = ERROR_KIND[status] ?? "unexpected_status";
  return { ok: false, error: { kind, status } };
}

function decode<S extends z.ZodMiniType, T>(
  schema: S,
  map: (value: z.infer<S>, origin: DataOrigin) => T,
  okStatuses: readonly number[]
) {
  return (status: number, body: unknown, origin: DataOrigin): PortResult<T> => {
    if (!okStatuses.includes(status)) return errorFor(status);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return failure("contract_violation", status);
    return { ok: true, value: map(parsed.data, origin) };
  };
}

export const decoders = {
  // 503 carries a Health body with status "unavailable".
  health: decode(v1.Health, mapHealth, [200, 503]),
  definitions: decode(v1.DrawDefinitionList, mapDefinitions, [200]),
  latest: decode(v1.ResultList, (l: v1.ResultList, o: DataOrigin) => l.data.map((r) => mapResult(r, o)), [200]),
  history: decode(v1.ResultPage, mapPage, [200]),
  draw: decode(v1.DrawDetail, mapDraw, [200])
};
