import { brokenDetails, publishedDetail, replayMock, stubFetch } from "../../test/scenarios/http";
import { HttpAdapter } from "./http";

const BASE = "https://api.example.invalid";
const adapter = (respond: Parameters<typeof stubFetch>[0], timeoutMs?: number) => {
  const stub = stubFetch(respond);
  const opts = timeoutMs === undefined ? { baseUrl: BASE, fetch: stub.fetch } : { baseUrl: BASE, fetch: stub.fetch, timeoutMs };
  return { http: new HttpAdapter(opts), calls: stub.calls };
};

describe("HttpAdapter", () => {
  it("reads every operation from a contract-valid server, never as MOCK_FIXTURE", async () => {
    const { http, calls } = adapter(replayMock);
    const latest = await http.getLatestResults();
    const defs = await http.listDrawDefinitions();
    const page = await http.listResults({ definitionId: "nl-dear-8pm", limit: 5 });
    const draw = await http.getDraw("nl-dear-1pm:2026-12-10");
    const health = await http.getHealth();
    expect(latest.ok && latest.value.every((r) => r.origin === "api" && r.status !== "MOCK_FIXTURE")).toBe(true);
    expect(defs.ok && defs.value.find((d) => d.id === "nl-dear-6pm")).toMatchObject({ status: "paused", schedule: null });
    expect(page.ok && page.value.items).toHaveLength(5);
    expect(draw.ok && draw.value).toMatchObject({ state: "published", status: "OFFICIAL_VERIFIED" });
    expect(health.ok && health.value.status).toBe("ok");
    expect(calls.map((c) => c.url)).toEqual([
      `${BASE}/v1/results/latest`, `${BASE}/v1/draw-definitions`,
      `${BASE}/v1/results?definition=nl-dear-8pm&limit=5`, `${BASE}/v1/draws/nl-dear-1pm:2026-12-10`, `${BASE}/v1/health`
    ]);
  });

  it("sends no credentials, refuses redirects and asks for JSON", async () => {
    const { http, calls } = adapter(replayMock);
    await http.getHealth();
    expect(calls[0]?.init).toMatchObject({ method: "GET", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" });
    expect(new Headers(calls[0]?.init?.headers).get("accept")).toBe("application/json");
  });

  it("passes the cursor back unchanged", async () => {
    const { http, calls } = adapter(replayMock);
    const first = await http.listResults({ limit: 3 });
    if (!first.ok || first.value.nextCursor === null) throw new Error("expected a next page");
    await http.listResults({ limit: 3, cursor: first.value.nextCursor });
    expect(calls[1]?.url).toBe(`${BASE}/v1/results?limit=3&cursor=${first.value.nextCursor}`);
  });

  it.each([
    [{ definitionId: "NL DEAR" }], [{ limit: 0 }], [{ limit: 101 }], [{ from: "1 Dec" }], [{ cursor: "a/b" }]
  ])("rejects invalid query %j without sending it", async (query) => {
    const { http, calls } = adapter(replayMock);
    expect(await http.listResults(query)).toEqual({ ok: false, error: { kind: "invalid_parameter", status: null } });
    expect(calls).toHaveLength(0);
  });

  it("rejects a draw id that could alter the path", async () => {
    const { http, calls } = adapter(replayMock);
    for (const id of ["../admin", "nl-dear-1pm:2026-12-10?x=1", "nl-dear-1pm:2026-12-10/..", ""]) {
      expect((await http.getDraw(id)).ok).toBe(false);
    }
    expect(calls).toHaveLength(0);
  });

  it.each([
    [400, "invalid_parameter"], [404, "not_found"], [500, "internal_error"], [503, "service_unavailable"], [405, "unexpected_status"], [418, "unexpected_status"]
  ])("status %i → %s", async (status, kind) => {
    const { http } = adapter(() => ({ status, body: { error: { code: "internal_error", message: "x" } } }));
    expect(await http.getDraw("nl-dear-1pm:2026-12-10")).toEqual({ ok: false, error: { kind, status } });
  });

  it("health 503 with a Health body is an answer, not an error", async () => {
    const { http } = adapter(() => ({ status: 503, body: { status: "unavailable", api_version: "1.0.0", database: "unavailable" } }));
    const res = await http.getHealth();
    expect(res.ok && res.value).toMatchObject({ status: "unavailable", database: "unavailable" });
  });

  describe("fails closed on any contract violation", () => {
    for (const [name, body] of Object.entries(brokenDetails())) {
      it(name, async () => {
        const { http } = adapter(() => ({ status: 200, body }));
        expect(await http.getDraw("nl-dear-8pm:2026-12-05")).toEqual({ ok: false, error: { kind: "contract_violation", status: 200 } });
      });
    }
    it("an unknown api_version", async () => {
      const { http } = adapter(() => ({ status: 200, body: { status: "ok", api_version: "2.0.0", database: "ok" } }));
      expect((await http.getHealth()).ok).toBe(false);
    });
    it("a body that is not JSON", async () => {
      const { http } = adapter(() => ({ status: 200, body: "<html></html>", contentType: "text/html" }));
      expect(await http.getLatestResults()).toEqual({ ok: false, error: { kind: "contract_violation", status: 200 } });
    });
    it("malformed JSON", async () => {
      const { http } = adapter(() => ({ status: 200, body: "{not json" }));
      expect(await http.getLatestResults()).toEqual({ ok: false, error: { kind: "contract_violation", status: 200 } });
    });
    it("one bad item fails the whole list (no partial success)", async () => {
      const good = publishedDetail().result;
      const bad = { ...(publishedDetail().result as object), verification: "MOCK_FIXTURE" };
      const { http } = adapter(() => ({ status: 200, body: { data: [good, bad] } }));
      expect((await http.getLatestResults()).ok).toBe(false);
    });
  });

  it("network failure, timeout and abort are distinct", async () => {
    expect(await adapter(() => new TypeError("Failed to fetch")).http.getHealth()).toEqual({ ok: false, error: { kind: "network", status: null } });
    expect(await adapter(() => "hang", 20).http.getHealth()).toEqual({ ok: false, error: { kind: "timeout", status: null } });
    const controller = new AbortController();
    const pending = adapter(() => "hang").http.getHealth(controller.signal);
    controller.abort();
    expect(await pending).toEqual({ ok: false, error: { kind: "aborted", status: null } });
  });

  it("normalises a trailing slash in the base URL", async () => {
    const stub = stubFetch(replayMock);
    await new HttpAdapter({ baseUrl: `${BASE}/`, fetch: stub.fetch }).getHealth();
    expect(stub.calls[0]?.url).toBe(`${BASE}/v1/health`);
  });
});
