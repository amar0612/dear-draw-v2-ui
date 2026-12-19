/**
 * Chooses the adapter from configuration (docs/API_INTEGRATION.md §4):
 *   mode unset or "mock"        → MockAdapter
 *   "api" + valid host          → HttpAdapter
 *   "api" without a valid host  → UnconfiguredAdapter (fails closed)
 *   any other mode              → UnconfiguredAdapter (fails closed; never mock)
 */
import { MOCK_SCENARIOS, type MockScenario } from "../../mocks";
import { HttpAdapter } from "./http";
import { MockAdapter } from "./mock";
import type { ResultsPort } from "./ports";
import { UnconfiguredAdapter } from "./unconfigured";

export interface RuntimeConfig {
  readonly dataMode?: string | undefined;
  readonly apiBaseUrl?: string | undefined;
  readonly mockScenario?: MockScenario | undefined;
  readonly fetch?: typeof fetch | undefined;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * A usable API origin: https (http only for a local host), no credentials,
 * query or fragment. Returns the normalised origin and path, or null.
 */
export function parseApiBaseUrl(value: string | undefined): string | null {
  if (value === undefined || value.trim() === "") return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  const secure = url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  if (!secure || url.username || url.password || url.search || url.hash) return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

/** `?mock=<scenario>`; anything unrecognised is the default scenario. */
export function readMockScenario(search: string): MockScenario {
  const value = new URLSearchParams(search).get("mock");
  return (MOCK_SCENARIOS as readonly string[]).includes(value ?? "") ? (value as MockScenario) : "default";
}

export function createResultsPort(config: RuntimeConfig): ResultsPort {
  const mode = config.dataMode?.trim() ?? "";
  if (mode === "" || mode === "mock") return new MockAdapter({ scenario: config.mockScenario ?? "default" });
  if (mode === "api") {
    const baseUrl = parseApiBaseUrl(config.apiBaseUrl);
    if (baseUrl !== null) return new HttpAdapter(config.fetch ? { baseUrl, fetch: config.fetch } : { baseUrl });
  }
  return new UnconfiguredAdapter();
}

export type { ResultsPort } from "./ports";
