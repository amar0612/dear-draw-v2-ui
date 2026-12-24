import type { DearDrawApi, DataMode } from "./client";
import { createFilesClient } from "./files";
import { createMonthStore } from "./monthStore";
import { createHttpClient, createUnconfiguredClient } from "./http";
import { MOCK_DEFINITIONS, MOCK_PUBLISH_DELAY_MS } from "./mock/dataset";
import { createMockClient } from "./mock/mockClient";
import { createMockRealtime } from "./mock/mockRealtime";
import { readMockScenario, type MockScenario } from "./mock/scenario";
import type { RealtimeSource } from "./realtime";
import { soonest } from "../domain/schedule";
import { createDemoAlerts, createServerAlerts, detectPlatform, type AlertsClient } from "../push/alerts";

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
  /** Result alerts: real Web Push in API mode with a push worker, a local demo in mock mode, else null. */
  alerts?: AlertsClient | null;
}

interface Env {
  VITE_DATA_MODE?: string;
  VITE_API_BASE_URL?: string;
  VITE_RESULTS_URL?: string;
  VITE_PUSH_URL?: string;
  VITE_VAPID_PUBLIC_KEY?: string;
}

function serverAlerts(env: Env): AlertsClient | null {
  const pushUrl = env.VITE_PUSH_URL?.trim() ?? "";
  const key = env.VITE_VAPID_PUBLIC_KEY?.trim() ?? "";
  if (typeof window === "undefined" || !/^https:\/\/[^\s/]+|^http:\/\/localhost(:\d+)?/.test(pushUrl) || !/^[A-Za-z0-9_-]{80,100}$/.test(key)) return null;
  return createServerAlerts({ pushUrl, vapidPublicKey: key, platform: detectPlatform() });
}

const realClock = () => new Date();

/**
 * Chooses the data source. Mock is the default and the only mode in use until
 * a public API host is explicitly approved; API mode with no host fails closed
 * rather than falling back to synthetic data.
 */
export function createApiRuntime(env: Env = import.meta.env, scenarioOverride?: MockScenario): ApiRuntime {
  if (env.VITE_DATA_MODE === "api") {
    // The published results files, when set, instead of the API: the same results, however many people open the site at once.
    const files = env.VITE_RESULTS_URL?.trim() ?? "";
    if (/^https:\/\/[^\s/]+/.test(files)) return { api: createFilesClient(files, undefined, undefined, createMonthStore()), mode: "api", scenario: null, baseUrl: files, clock: realClock, realtime: null, alerts: serverAlerts(env) };
    const baseUrl = env.VITE_API_BASE_URL?.trim() ?? "";
    if (!/^https?:\/\/[^\s/]+/.test(baseUrl)) return { api: createUnconfiguredClient(), mode: "api", scenario: null, baseUrl: null, clock: realClock, realtime: null, alerts: null };
    return { api: createHttpClient(baseUrl), mode: "api", scenario: null, baseUrl, clock: realClock, realtime: null, alerts: serverAlerts(env) };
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
  const api = createMockClient({ scenario, now: clock, publishDelayMs });
  const realtime = scenario === "default" || scenario === "live" ? createMockRealtime({ definitions: MOCK_DEFINITIONS, clock, publishDelayMs }) : null;
  const alerts = typeof window === "undefined" ? null : createDemoAlerts({ api, realtime, platform: detectPlatform() });
  return { api, mode: "mock", scenario, baseUrl: null, clock, realtime, alerts };
}
