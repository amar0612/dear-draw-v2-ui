import { Capacitor } from "@capacitor/core";
import type { ApiRuntime } from "../api/config";
import { createFilesClient } from "../api/files";
import { createHttpClient, createUnconfiguredClient } from "../api/http";
import { createMonthStore } from "../api/monthStore";
import { nativeFetch } from "./nativeFetch";

const https = (address: string | undefined) => { const a = address?.trim() ?? ""; return /^https:\/\/[^\s/]+/.test(a) ? a : null; };

/**
 * Real results only: with no https address every call fails closed. There is no mock data in this build.
 * The published files (VITE_RESULTS_URL) are used when given; otherwise the results API.
 */
export function createAndroidRuntime(api = import.meta.env.VITE_API_BASE_URL, files = import.meta.env.VITE_RESULTS_URL): ApiRuntime {
  const native = Capacitor.isNativePlatform() ? nativeFetch : undefined;
  const baseUrl = https(files) ?? (files?.trim() ? null : https(api));
  const client = !baseUrl ? createUnconfiguredClient() : https(files) ? createFilesClient(baseUrl, native, undefined, createMonthStore()) : createHttpClient(baseUrl, native);
  return { api: client, mode: "api", scenario: null, baseUrl, clock: () => new Date(), realtime: null, alerts: null };
}
