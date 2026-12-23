import { Capacitor } from "@capacitor/core";
import type { ApiRuntime } from "../api/config";
import { createHttpClient, createUnconfiguredClient } from "../api/http";
import { nativeFetch } from "./nativeFetch";

/** Real results only: with no https address every call fails closed. There is no mock data in this build. */
export function createAndroidRuntime(address: string | undefined = import.meta.env.VITE_API_BASE_URL): ApiRuntime {
  const baseUrl = address?.trim() ?? "";
  const ok = /^https:\/\/[^\s/]+/.test(baseUrl);
  const api = !ok ? createUnconfiguredClient() : Capacitor.isNativePlatform() ? createHttpClient(baseUrl, nativeFetch) : createHttpClient(baseUrl);
  return { api, mode: "api", scenario: null, baseUrl: ok ? baseUrl : null, clock: () => new Date(), realtime: null, alerts: null };
}
