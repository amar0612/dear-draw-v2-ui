import { CapacitorHttp } from "@capacitor/core";

const TIMEOUT_MS = 15_000;

/**
 * A `fetch` for the results client that uses the phone's own network stack.
 * The app has no web origin, so the API's browser allow-list does not apply to
 * it and stays as strict as it is. GET only: the results API is read-only.
 */
export const nativeFetch: typeof fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const signal = init?.signal;
  signal?.throwIfAborted();
  const request = CapacitorHttp.get({ url, headers: { Accept: "application/json" }, responseType: "json", connectTimeout: TIMEOUT_MS, readTimeout: TIMEOUT_MS });
  const res = await (signal ? Promise.race([request, aborted(signal)]) : request);
  const body: unknown = res.data;
  // A body that isn't JSON arrives as text; passing it on unquoted keeps it a parse error for the client.
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status: res.status, headers: { "content-type": "application/json" } });
};

/** The native request can't be cancelled; its late answer is dropped instead. */
function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true }));
}
