import type { DearDrawApi, DataMode } from "./client";
import { createHttpClient, createUnconfiguredClient } from "./http";
import { createMockClient } from "./mock/mockClient";
import { readMockScenario, type MockScenario } from "./mock/scenario";

export interface ApiRuntime {
  api: DearDrawApi;
  mode: DataMode;
  /** Set only in mock mode. */
  scenario: MockScenario | null;
  /** Set only in API mode with a configured host. */
  baseUrl: string | null;
}

/**
 * Chooses the data source. Mock is the default and the only mode in use until
 * a public API host is explicitly approved; API mode with no host fails closed
 * rather than falling back to synthetic data.
 */
export function createApiRuntime(env: { VITE_DATA_MODE?: string; VITE_API_BASE_URL?: string } = import.meta.env): ApiRuntime {
  if (env.VITE_DATA_MODE === "api") {
    const baseUrl = env.VITE_API_BASE_URL?.trim() ?? "";
    if (!/^https?:\/\/[^\s/]+/.test(baseUrl)) return { api: createUnconfiguredClient(), mode: "api", scenario: null, baseUrl: null };
    return { api: createHttpClient(baseUrl), mode: "api", scenario: null, baseUrl };
  }
  const scenario = readMockScenario();
  return { api: createMockClient({ scenario }), mode: "mock", scenario, baseUrl: null };
}
