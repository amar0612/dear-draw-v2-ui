/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (default) or "api". */
  readonly VITE_DATA_MODE?: string;
  /** Approved https API host for "api" mode. */
  readonly VITE_API_BASE_URL?: string;
  /** "enabled" lets ?session=mock-retailer grant the labelled mock retailer session. Never set for a deployed build. */
  readonly VITE_MOCK_SESSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
