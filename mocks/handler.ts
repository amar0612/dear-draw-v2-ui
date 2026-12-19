/**
 * A synthetic, in-memory stand-in for the public API v1. It takes the same
 * request path an HTTP client would send and answers with the status and
 * wire body the contract allows, applying the backend's documented rules:
 * strict parameters (unknown or repeated → 400), contract patterns, real
 * calendar dates, from ≤ to, limit 1–100 (default 20), opaque keyset cursors,
 * newest first. Every response carries the MOCK_FIXTURE marker.
 *
 * Choices the backend documents do not pin down, made here conservatively:
 * a well-formed but unknown definition is 404; a draw that does not exist
 * (including any 6 PM draw, which has no schedule) is 404.
 */
import { mockDraws } from "./dataset";
import { DEFINITIONS } from "./registry";
import { MOCK_MARKER, type MockResponse, type WireError, type WireHealth } from "./types";

export const MOCK_SCENARIOS = ["default", "empty", "unavailable", "error", "slow"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

const DEFINITION_ID = /^[a-z0-9][a-z0-9-]{2,60}$/;
const DRAW_ID = /^([a-z0-9][a-z0-9-]{2,60}):([0-9]{4}-[0-9]{2}-[0-9]{2})$/;
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const CURSOR = /^[A-Za-z0-9_-]{1,512}$/;

const MESSAGES: Record<WireError["error"]["code"], string> = {
  invalid_parameter: "A parameter is invalid.",
  not_found: "Not found.",
  method_not_allowed: "Method not allowed.",
  service_unavailable: "The service is temporarily unavailable.",
  internal_error: "An internal error occurred."
};
const STATUS: Record<WireError["error"]["code"], number> = {
  invalid_parameter: 400, not_found: 404, method_not_allowed: 405, service_unavailable: 503, internal_error: 500
};

const respond = (status: number, body: unknown): MockResponse => ({ marker: MOCK_MARKER, status, body });
const fail = (code: WireError["error"]["code"]): MockResponse =>
  respond(STATUS[code], { error: { code, message: MESSAGES[code] } } satisfies WireError);

function isCalendarDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Strict query: only the allowed names, each at most once. */
function readQuery(search: URLSearchParams, allowed: readonly string[]): Map<string, string> | null {
  const out = new Map<string, string>();
  for (const [k, v] of search) {
    if (!allowed.includes(k) || out.has(k)) return null;
    out.set(k, v);
  }
  return out;
}

const encodeCursor = (date: string, id: string): string =>
  btoa(`${date}|${id}`).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function decodeCursor(cursor: string): { date: string; id: string } | null {
  try {
    const [date, id, extra] = atob(cursor.replace(/-/g, "+").replace(/_/g, "/")).split("|");
    if (extra !== undefined || date === undefined || id === undefined || !isCalendarDate(date) || !DRAW_ID.test(id)) return null;
    return { date, id };
  } catch {
    return null;
  }
}

const knownDefinition = (id: string): boolean => DEFINITIONS.some((d) => d.id === id);

/** Answer one GET request. `path` is the path and query, e.g. "/v1/results?limit=5". */
export function handleMockRequest(path: string, scenario: MockScenario = "default"): MockResponse {
  const url = new URL(path, "http://mock.invalid");
  const route = url.pathname;

  if (route === "/v1/health") {
    if (readQuery(url.searchParams, []) === null) return fail("invalid_parameter");
    const health: WireHealth = scenario === "unavailable"
      ? { status: "unavailable", api_version: "1.0.0", database: "unavailable" }
      : { status: "ok", api_version: "1.0.0", database: "ok" };
    return respond(scenario === "unavailable" ? 503 : 200, health);
  }
  if (scenario === "unavailable") return fail("service_unavailable");
  if (scenario === "error") return fail("internal_error");
  const draws = scenario === "empty" ? [] : mockDraws();

  if (route === "/v1/draw-definitions") {
    if (readQuery(url.searchParams, []) === null) return fail("invalid_parameter");
    return respond(200, { data: DEFINITIONS.map((d) => structuredClone(d)) });
  }

  if (route === "/v1/results/latest") {
    const q = readQuery(url.searchParams, ["definition"]);
    if (q === null) return fail("invalid_parameter");
    const def = q.get("definition");
    if (def !== undefined && !DEFINITION_ID.test(def)) return fail("invalid_parameter");
    if (def !== undefined && !knownDefinition(def)) return fail("not_found");
    const seen = new Set<string>();
    const data = [];
    for (const { draw, result } of draws) {
      if (!result || seen.has(draw.definition_id) || (def !== undefined && draw.definition_id !== def)) continue;
      seen.add(draw.definition_id);
      data.push(structuredClone(result));
    }
    return respond(200, { data });
  }

  if (route === "/v1/results") {
    const q = readQuery(url.searchParams, ["definition", "from", "to", "limit", "cursor"]);
    if (q === null) return fail("invalid_parameter");
    const def = q.get("definition");
    const from = q.get("from");
    const to = q.get("to");
    const limitText = q.get("limit");
    const cursorText = q.get("cursor");
    if (def !== undefined && !DEFINITION_ID.test(def)) return fail("invalid_parameter");
    if ((from !== undefined && !isCalendarDate(from)) || (to !== undefined && !isCalendarDate(to))) return fail("invalid_parameter");
    if (from !== undefined && to !== undefined && from > to) return fail("invalid_parameter");
    const limit = limitText === undefined ? 20 : /^[0-9]{1,3}$/.test(limitText) ? Number(limitText) : NaN;
    if (!(limit >= 1 && limit <= 100)) return fail("invalid_parameter");
    let after: { date: string; id: string } | null = null;
    if (cursorText !== undefined) {
      after = CURSOR.test(cursorText) ? decodeCursor(cursorText) : null;
      if (after === null) return fail("invalid_parameter");
    }
    if (def !== undefined && !knownDefinition(def)) return fail("not_found");

    const rows = draws.filter(({ draw, result }) =>
      result !== null &&
      (def === undefined || draw.definition_id === def) &&
      (from === undefined || draw.draw_date >= from) &&
      (to === undefined || draw.draw_date <= to) &&
      (after === null || draw.draw_date < after.date || (draw.draw_date === after.date && draw.draw_id < after.id)));
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const next = rows.length > limit && last ? encodeCursor(last.draw.draw_date, last.draw.draw_id) : null;
    return respond(200, { data: page.map((r) => structuredClone(r.result)), page: { limit, next_cursor: next } });
  }

  const drawMatch = /^\/v1\/draws\/([^/]+)$/.exec(route);
  if (drawMatch) {
    if (readQuery(url.searchParams, []) === null) return fail("invalid_parameter");
    const drawId = decodeURIComponent(drawMatch[1] ?? "");
    const parts = DRAW_ID.exec(drawId);
    if (!parts || !isCalendarDate(parts[2] ?? "")) return fail("invalid_parameter");
    const found = draws.find((d) => d.draw.draw_id === drawId);
    if (!found) return fail("not_found");
    return respond(200, { draw: { ...found.draw }, result: found.result ? structuredClone(found.result) : null });
  }

  return fail("not_found");
}
