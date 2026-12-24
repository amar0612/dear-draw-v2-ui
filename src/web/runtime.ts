import type { ApiRuntime } from "../api/config";
import { createFilesClient } from "../api/files";
import { createUnconfiguredClient } from "../api/http";
import { createMonthStore } from "../android/monthStore";

/** Real results only, from the published files. With no https address every call fails closed. */
export function createWebRuntime(files = import.meta.env.VITE_RESULTS_URL?.trim() ?? ""): ApiRuntime {
  const baseUrl = /^https:\/\/[^\s/]+/.test(files) ? files : null;
  return { api: baseUrl ? createFilesClient(baseUrl, undefined, undefined, createMonthStore()) : createUnconfiguredClient(), mode: "api", scenario: null, baseUrl, clock: () => new Date(), realtime: null, alerts: null };
}
