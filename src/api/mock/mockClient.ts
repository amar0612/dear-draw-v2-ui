import type { DearDrawApi } from "../client";
import { ApiError } from "../errors";
import type { DrawDetail, ListResultsQuery, Result } from "../types";
import { isCalendarDate } from "../../domain/time";
import { DEFINITION_ID_RE, parseDrawId } from "../../domain/drawId";
import { MOCK_DEFINITIONS, buildMockDraws, type MockDraw } from "./dataset";
import type { MockScenario } from "./scenario";

export interface MockClientOptions {
  scenario?: MockScenario;
  /** Simulated network latency in ms (default 280; "slow" uses 2500). */
  latencyMs?: number;
  /** Clock for "today" and pending/published transitions. */
  now?: () => Date;
  /** Time after a draw's scheduled instant at which today's result is published. */
  publishDelayMs?: number;
}

const CURSOR_RE = /^[A-Za-z0-9_-]{1,512}$/;

function b64url(s: string): string {
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s: string): string {
  return atob(s.replace(/-/g, "+").replace(/_/g, "/"));
}

function invalid(msg: string): ApiError {
  return new ApiError("invalid_parameter", 400, "invalid_parameter", msg);
}

/**
 * In-browser implementation of the contract over synthetic data. It applies
 * the same parameter rules, ordering, pagination and error codes as the
 * backend handler so the UI is exercised against realistic behaviour.
 */
export function createMockClient(options: MockClientOptions = {}): DearDrawApi {
  const scenario = options.scenario ?? "default";
  const latency = options.latencyMs ?? (scenario === "slow" ? 2500 : 280);
  const now = options.now ?? (() => new Date());
  const publishDelayMs = options.publishDelayMs;

  const store = (): MockDraw[] => (scenario === "empty" ? [] : buildMockDraws(now(), publishDelayMs));
  const published = (): Result[] => store().flatMap((d) => (d.result ? [d.result] : []));

  async function delay(signal?: AbortSignal): Promise<void> {
    if (latency <= 0) return;
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, latency);
      signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); }, { once: true });
    });
  }

  async function respond<T>(fn: () => T, signal?: AbortSignal): Promise<T> {
    await delay(signal);
    if (scenario === "unavailable") throw new ApiError("unavailable", 503, "service_unavailable", "Service unavailable.");
    if (scenario === "error") throw new ApiError("internal", 500, "internal_error", "Internal error.");
    return structuredClone(fn());
  }

  function checkDefinition(definition: string | undefined): void {
    if (definition === undefined) return;
    if (!DEFINITION_ID_RE.test(definition)) throw invalid("Parameter 'definition' is not a valid definition id.");
    if (!MOCK_DEFINITIONS.some((d) => d.id === definition)) throw new ApiError("not_found", 404, "not_found", "Unknown draw definition.");
  }

  return {
    // Health answers 200 or 503 with the same body; the client resolves both.
    getHealth: async (signal) => {
      await delay(signal);
      const status = scenario === "unavailable" ? "unavailable" : "ok";
      return { status, api_version: "1.0.0", database: status };
    },

    listDrawDefinitions: (signal) => respond(() => ({ data: MOCK_DEFINITIONS }), signal),

    getLatestResults: (query = {}, signal) =>
      respond(() => {
        checkDefinition(query.definition);
        const seen = new Set<string>();
        const data: Result[] = [];
        for (const r of published()) {
          if (query.definition && r.definition_id !== query.definition) continue;
          if (seen.has(r.definition_id)) continue;
          seen.add(r.definition_id);
          data.push(r);
        }
        return { data };
      }, signal),

    listResults: (query: ListResultsQuery = {}, signal) =>
      respond(() => {
        const { definition, from, to, cursor } = query;
        checkDefinition(definition);
        if (from !== undefined && !isCalendarDate(from)) throw invalid("Parameter 'from' must be a calendar date (YYYY-MM-DD).");
        if (to !== undefined && !isCalendarDate(to)) throw invalid("Parameter 'to' must be a calendar date (YYYY-MM-DD).");
        if (from && to && from > to) throw invalid("Parameter 'from' must not be after 'to'.");
        const limit = query.limit ?? 20;
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw invalid("Parameter 'limit' must be an integer from 1 to 100.");
        let after: { d: string; i: string } | null = null;
        if (cursor !== undefined) {
          if (!CURSOR_RE.test(cursor)) throw invalid("Parameter 'cursor' is not valid.");
          try {
            const o = JSON.parse(unb64url(cursor)) as { v?: unknown; d?: unknown; i?: unknown };
            if (o.v !== 1 || typeof o.d !== "string" || typeof o.i !== "string") throw new Error();
            after = { d: o.d, i: o.i };
          } catch {
            throw invalid("Parameter 'cursor' is not valid.");
          }
        }
        const rows = published().filter((r) => {
          if (definition && r.definition_id !== definition) return false;
          if (from && r.draw_date < from) return false;
          if (to && r.draw_date > to) return false;
          if (after && !(r.draw_date < after.d || (r.draw_date === after.d && r.draw_id < after.i))) return false;
          return true;
        });
        const data = rows.slice(0, limit);
        const last = data[data.length - 1];
        const next_cursor = rows.length > limit && last ? b64url(JSON.stringify({ v: 1, d: last.draw_date, i: last.draw_id })) : null;
        return { data, page: { limit, next_cursor } };
      }, signal),

    getDraw: (drawId, signal) =>
      respond((): DrawDetail => {
        const parsed = parseDrawId(drawId);
        if (!parsed) throw invalid("Draw id must look like <definition>:<YYYY-MM-DD>.");
        const hit = store().find((d) => d.draw.draw_id === drawId);
        if (!hit) throw new ApiError("not_found", 404, "not_found", "Unknown draw.");
        return { draw: hit.draw, result: hit.result };
      }, signal)
  };
}
