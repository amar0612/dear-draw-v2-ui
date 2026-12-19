import { readAppConfig } from "./config";

const prod = { DEV: false };
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
};

describe("readAppConfig", () => {
  it("defaults: mock data, default scenario, no mock session", () => {
    expect(readAppConfig(prod, "")).toEqual({
      runtime: { dataMode: undefined, apiBaseUrl: undefined, mockScenario: "default" },
      session: { allowMock: false, requested: null }
    });
  });

  it("a production build ignores ?session=mock-retailer entirely", () => {
    const storage = memory();
    expect(readAppConfig(prod, "?session=mock-retailer", storage).session).toEqual({ allowMock: false, requested: null });
    expect(storage.getItem("dd.dev.session")).toBeNull();
  });

  it("development builds, or builds with VITE_MOCK_SESSION=enabled, may request it", () => {
    expect(readAppConfig({ DEV: true }, "?session=mock-retailer").session).toEqual({ allowMock: true, requested: "mock-retailer" });
    expect(readAppConfig({ DEV: false, VITE_MOCK_SESSION: "enabled" }, "?session=mock-retailer").session.allowMock).toBe(true);
    expect(readAppConfig({ DEV: false, VITE_MOCK_SESSION: "true" }, "?session=mock-retailer").session.allowMock).toBe(false);
  });

  it("remembers URL switches for the tab", () => {
    const storage = memory();
    readAppConfig({ DEV: true }, "?mock=empty&session=mock-retailer", storage);
    expect(readAppConfig({ DEV: true }, "", storage)).toMatchObject({ runtime: { mockScenario: "empty" }, session: { requested: "mock-retailer" } });
  });

  it("passes the data mode and host through unchanged", () => {
    expect(readAppConfig({ DEV: false, VITE_DATA_MODE: "api", VITE_API_BASE_URL: "https://api.example.invalid" }, "").runtime)
      .toMatchObject({ dataMode: "api", apiBaseUrl: "https://api.example.invalid" });
  });
});
