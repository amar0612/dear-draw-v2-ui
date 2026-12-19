/**
 * Startup configuration: build-time env plus the development-only URL
 * switches (?mock=<scenario>, ?session=mock-retailer). URL switches are kept
 * for the browser tab in sessionStorage so reloads and deep links keep them.
 */
import { MOCK_SESSION_PARAM, readMockScenario, type RuntimeConfig, type SessionConfig } from "../services";

export interface AppEnv {
  readonly DEV: boolean;
  readonly VITE_DATA_MODE?: string | undefined;
  readonly VITE_API_BASE_URL?: string | undefined;
  readonly VITE_MOCK_SESSION?: string | undefined;
}

export interface AppConfig {
  readonly runtime: RuntimeConfig;
  readonly session: SessionConfig;
}

const KEYS = { mock: "dd.dev.mock", session: "dd.dev.session" } as const;

type TabStorage = Pick<Storage, "getItem" | "setItem">;

function remembered(params: URLSearchParams, name: string, key: string, storage: TabStorage | undefined): string | null {
  const fromUrl = params.get(name);
  try {
    if (fromUrl !== null) storage?.setItem(key, fromUrl);
    return fromUrl ?? storage?.getItem(key) ?? null;
  } catch {
    return fromUrl;
  }
}

export function readAppConfig(env: AppEnv, search: string, storage?: TabStorage): AppConfig {
  const params = new URLSearchParams(search);
  const allowMock = env.DEV || env.VITE_MOCK_SESSION === "enabled";
  const scenario = remembered(params, "mock", KEYS.mock, storage);
  const requested = allowMock ? remembered(params, MOCK_SESSION_PARAM, KEYS.session, storage) : null;
  return {
    runtime: {
      dataMode: env.VITE_DATA_MODE,
      apiBaseUrl: env.VITE_API_BASE_URL,
      mockScenario: readMockScenario(scenario === null ? "" : `?mock=${encodeURIComponent(scenario)}`)
    },
    session: { allowMock, requested }
  };
}
