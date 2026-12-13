import { describe, expect, it, vi } from "vitest";
import { createApiRuntime } from "./config";
import { createHttpClient } from "./http";

function fakeFetch(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

describe("http client", () => {
  it("builds contract URLs and passes the cursor unchanged", async () => {
    const f = fakeFetch(200, { data: [], page: { limit: 20, next_cursor: null } });
    const api = createHttpClient("https://api.example.test/", f);
    await api.listResults({ definition: "nl-dear-1pm", from: "2026-11-01", to: "2026-11-30", limit: 20, cursor: "eyJ2IjoxfQ_-" });
    const url = new URL(String(f.mock.calls[0]![0]));
    expect(url.origin + url.pathname).toBe("https://api.example.test/v1/results");
    expect(Object.fromEntries(url.searchParams)).toEqual({ definition: "nl-dear-1pm", from: "2026-11-01", to: "2026-11-30", limit: "20", cursor: "eyJ2IjoxfQ_-" });
    expect(f.mock.calls[0]![1]).toMatchObject({ method: "GET" });
  });

  it("encodes the draw id path segment", async () => {
    const f = fakeFetch(200, {});
    await createHttpClient("https://api.example.test", f).getDraw("nl-dear-1pm:2026-11-26");
    expect(String(f.mock.calls[0]![0])).toBe("https://api.example.test/v1/draws/nl-dear-1pm%3A2026-11-26");
  });

  it.each([
    [400, "invalid_parameter", "invalid_parameter"],
    [404, "not_found", "not_found"],
    [503, "service_unavailable", "unavailable"],
    [500, "internal_error", "internal"]
  ] as const)("maps %i to %s", async (status, code, kind) => {
    const api = createHttpClient("https://api.example.test", fakeFetch(status, { error: { code, message: "x" } }));
    await expect(api.getLatestResults()).rejects.toMatchObject({ kind, status, code });
  });

  it("resolves health for 503 with the same body shape", async () => {
    const api = createHttpClient("https://api.example.test", fakeFetch(503, { status: "unavailable", api_version: "1.0.0", database: "unavailable" }));
    await expect(api.getHealth()).resolves.toMatchObject({ status: "unavailable" });
  });

  it("maps network failure to unavailable", async () => {
    const api = createHttpClient("https://api.example.test", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await expect(api.listDrawDefinitions()).rejects.toMatchObject({ kind: "unavailable" });
  });
});

describe("runtime selection", () => {
  it("defaults to the mock", () => {
    expect(createApiRuntime({}).mode).toBe("mock");
  });
  it("fails closed in API mode without a host and never falls back to mock data", async () => {
    const rt = createApiRuntime({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: "" });
    expect(rt.mode).toBe("api");
    await expect(rt.api.getLatestResults()).rejects.toMatchObject({ kind: "not_configured" });
  });
});
