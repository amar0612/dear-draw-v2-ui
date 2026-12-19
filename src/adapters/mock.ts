/**
 * MockAdapter: synthetic fixtures from mocks/. Requests go through the same
 * path builder, Zod validation and mapping as HttpAdapter, so the mock cannot
 * pass data the real API could not. Every result is MOCK_FIXTURE, and any
 * response not marked MOCK_FIXTURE is rejected.
 */
import { handleMockRequest, MOCK_MARKER, type MockResponse, type MockScenario } from "../../mocks";
import type { DrawDefinitionView, DrawView, HealthView, ResultPageView, ResultView } from "../domain/results";
import { failure, type HistoryQuery, type LatestQuery, type PortResult, type ResultsPort } from "./ports";
import { decoders, paths, type BuiltPath } from "./protocol";

export interface MockAdapterOptions {
  readonly scenario?: MockScenario;
  /** Extra latency per call. The "slow" scenario uses SLOW_DELAY_MS when this is not set. */
  readonly delayMs?: number;
  /** For tests only: replace the fixture source. */
  readonly handler?: (path: string, scenario: MockScenario) => unknown;
}

export const SLOW_DELAY_MS = 3_000;

function isMarked(response: unknown): response is MockResponse {
  return (
    typeof response === "object" && response !== null &&
    (response as { marker?: unknown }).marker === MOCK_MARKER &&
    typeof (response as { status?: unknown }).status === "number"
  );
}

/** Resolves true after `ms`, or false as soon as `signal` aborts. Always removes its listener and timer. */
export function wait(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (ms <= 0) return Promise.resolve(true);
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export class MockAdapter implements ResultsPort {
  readonly origin = "mock" as const;
  readonly scenario: MockScenario;
  readonly #delayMs: number;
  readonly #handler: (path: string, scenario: MockScenario) => unknown;

  constructor(options: MockAdapterOptions = {}) {
    this.scenario = options.scenario ?? "default";
    this.#delayMs = options.delayMs ?? (this.scenario === "slow" ? SLOW_DELAY_MS : 0);
    this.#handler = options.handler ?? handleMockRequest;
  }

  getHealth(signal?: AbortSignal): Promise<PortResult<HealthView>> {
    return this.#run(paths.health(), decoders.health, signal);
  }
  listDrawDefinitions(signal?: AbortSignal): Promise<PortResult<readonly DrawDefinitionView[]>> {
    return this.#run(paths.definitions(), decoders.definitions, signal);
  }
  getLatestResults(query?: LatestQuery, signal?: AbortSignal): Promise<PortResult<readonly ResultView[]>> {
    return this.#run(paths.latest(query), decoders.latest, signal);
  }
  listResults(query?: HistoryQuery, signal?: AbortSignal): Promise<PortResult<ResultPageView>> {
    return this.#run(paths.history(query), decoders.history, signal);
  }
  getDraw(drawId: string, signal?: AbortSignal): Promise<PortResult<DrawView>> {
    return this.#run(paths.draw(drawId), decoders.draw, signal);
  }

  async #run<T>(
    built: BuiltPath,
    decode: (status: number, body: unknown, origin: "mock") => PortResult<T>,
    signal?: AbortSignal
  ): Promise<PortResult<T>> {
    if (!built.ok) return built;
    if (!(await wait(this.#delayMs, signal))) return failure("aborted");
    const response = this.#handler(built.path, this.scenario);
    if (!isMarked(response)) return failure("contract_violation");
    return decode(response.status, response.body, "mock");
  }
}
