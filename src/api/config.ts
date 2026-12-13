import type { DearDrawApi, DataMode } from "./client";
import { createHttpClient, createUnconfiguredClient } from "./http";
import { MOCK_DEFINITIONS, MOCK_PUBLISH_DELAY_MS } from "./mock/dataset";
import { createMockClient } from "./mock/mockClient";
import { createMockRealtime } from "./mock/mockRealtime";
import { readMockScenario, type MockScenario } from "./mock/scenario";
import type { RealtimeSource } from "./realtime";
import { soonest } from "../domain/schedule";

export interface ApiRuntime {
  api: DearDrawApi;
  mode: DataMode;
  /** Set only in mock mode. */
  scenario: MockScenario | null;
  /** Set only in API mode with a configured host. */
  baseUrl: string | null;
  /** Clock for countdowns and "today". Real time except in the mock "live" demo. */
  clock?: () => Date;
  /** Push channel, if the data source has one; otherwise the UI polls. */
  realtime?: RealtimeSource | null;
}

const realClock = () => new Date();

/**
 * Chooses the data source. Mock is the default and the only mode in use until
 * a public API host is explicitly approved; API mode with no host fails closed
 * rather than falling back to synthetic data.
 */
export function createApiRuntime(env: { VITE_DATA_MODE?: string; VITE_API_BASE_URL?: string } = import.meta.env, scenarioOverride?: MockScenario): ApiRuntime {
  if (env.VITE_DATA_MODE === "api") {
    const baseUrl = env.VITE_API_BASE_URL?.trim() ?? "";
    if (!/^https?:\/\/[^\s/]+/.test(baseUrl)) return { api: createUnconfiguredClient(), mode: "api", scenario: null, baseUrl: null, clock: realClock, realtime: null };
    return { api: createHttpClient(baseUrl), mode: "api", scenario: null, baseUrl, clock: realClock, realtime: null };
  }
  const scenario = scenarioOverride ?? readMockScenario();
  let clock = realClock;
  let publishDelayMs = MOCK_PUBLISH_DELAY_MS;
  if (scenario === "live") {
    const real = Date.now();
    const next = soonest(MOCK_DEFINITIONS, new Date(real));
    const offset = next ? Date.parse(next.at) - (real + 12_000) : 0;
    clock = () => new Date(Date.now() + offset);
    publishDelayMs = 15_000;
  }
  return {
    api: createMockClient({ scenario, now: clock, publishDelayMs }),
    mode: "mock",
    scenario,
    baseUrl: null,
    clock,
    realtime: scenario === "default" || scenario === "live" ? createMockRealtime({ definitions: MOCK_DEFINITIONS, clock, publishDelayMs }) : null
  };
}
