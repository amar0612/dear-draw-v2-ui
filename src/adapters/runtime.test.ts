import { HttpAdapter } from "./http";
import { MockAdapter } from "./mock";
import { createResultsPort, parseApiBaseUrl, readMockScenario } from "./runtime";
import { UnconfiguredAdapter } from "./unconfigured";

describe("adapter selection (API_INTEGRATION §4)", () => {
  it.each([[undefined], [""], ["mock"], [" mock "]])("mode %j → MockAdapter", (dataMode) => {
    expect(createResultsPort({ dataMode })).toBeInstanceOf(MockAdapter);
  });

  it("api + valid host → HttpAdapter", () => {
    expect(createResultsPort({ dataMode: "api", apiBaseUrl: "https://api.example.invalid" })).toBeInstanceOf(HttpAdapter);
  });

  it.each([
    ["api", undefined], ["api", ""], ["api", "not a url"], ["api", "http://api.example.invalid"], ["api", "ftp://x.invalid"],
    ["API", "https://api.example.invalid"], ["live", "https://api.example.invalid"], ["mocks", undefined]
  ])("mode %j with host %j fails closed, never mock", async (dataMode, apiBaseUrl) => {
    const port = createResultsPort({ dataMode, apiBaseUrl });
    expect(port).toBeInstanceOf(UnconfiguredAdapter);
    expect(port.origin).toBe("none");
    for (const res of await Promise.all([port.getHealth(), port.listDrawDefinitions(), port.getLatestResults(), port.listResults(), port.getDraw("nl-dear-1pm:2026-12-10")])) {
      expect(res).toEqual({ ok: false, error: { kind: "unconfigured", status: null } });
    }
  });

  it("passes the mock scenario through", () => {
    const port = createResultsPort({ dataMode: "mock", mockScenario: "empty" });
    expect(port instanceof MockAdapter && port.scenario).toBe("empty");
  });
});

describe("parseApiBaseUrl", () => {
  it.each([
    ["https://api.example.invalid", "https://api.example.invalid"],
    ["https://api.example.invalid/", "https://api.example.invalid"],
    ["https://api.example.invalid/base/", "https://api.example.invalid/base"],
    ["http://localhost:8787", "http://localhost:8787"],
    ["http://127.0.0.1:8787/", "http://127.0.0.1:8787"],
    ["http://api.example.invalid", null],
    ["https://user:pass@api.example.invalid", null],
    ["https://api.example.invalid?x=1", null],
    ["https://api.example.invalid#x", null],
    ["javascript:alert(1)", null],
    ["", null],
    [undefined, null]
  ])("%j → %j", (input, expected) => {
    expect(parseApiBaseUrl(input)).toBe(expected);
  });
});

describe("readMockScenario", () => {
  it.each([["?mock=empty", "empty"], ["?mock=slow", "slow"], ["?mock=live", "default"], ["", "default"], ["?mock=", "default"]])("%j → %s", (search, expected) => {
    expect(readMockScenario(search)).toBe(expected);
  });
});
