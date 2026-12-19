import { failure, type ResultsPort } from "../adapters/ports";
import { createServices } from ".";
import { createHealthService } from "./health";

describe("results service", () => {
  it("walks history keeping the same filters, and stops at the last page", async () => {
    const { results } = createServices({ dataMode: "mock" });
    const filters = { definitionId: "nl-dear-8pm", from: "2026-11-20", to: "2026-12-14", limit: 10 };
    let page = await results.history(filters);
    const ids: string[] = [];
    for (let i = 0; i < 20; i++) {
      if (!page.ok) throw new Error("page failed");
      expect(page.value.filters).toEqual(filters);
      ids.push(...page.value.items.map((r) => r.drawId));
      const next = results.nextPage(page.value);
      if (next === null) break;
      page = await next;
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith("nl-dear-8pm:"))).toBe(true);
    // 25 dates; 8 PM pending (14th), under review (13th) and missing (20th) carry no result.
    expect(ids).toHaveLength(22);
  });

  it("latest, draw and definitions come through the port", async () => {
    const { results, origin } = createServices({});
    expect(origin).toBe("mock");
    const latest = await results.latest();
    expect(latest.ok && latest.value.map((r) => r.drawId)).toEqual(["nl-dear-1pm:2026-12-14", "nl-dear-8pm:2026-12-12"]);
    const draw = await results.draw("nl-dear-8pm:2026-12-13");
    expect(draw.ok && draw.value.status).toBe("QUARANTINED");
    const defs = await results.definitions();
    expect(defs.ok && defs.value).toHaveLength(3);
  });

  it("API mode without a host yields no data at all", async () => {
    const { results, origin } = createServices({ dataMode: "api" });
    expect(origin).toBe("none");
    expect((await results.latest()).ok).toBe(false);
  });
});

describe("health service", () => {
  it.each([
    [{}, "ok"],
    [{ mockScenario: "unavailable" as const }, "unavailable"],
    [{ dataMode: "api" }, "unconfigured"]
  ])("%j → %s", async (config, state) => {
    expect((await createServices(config).health.status()).state).toBe(state);
  });

  it.each([
    ["network", "unreachable"], ["timeout", "unreachable"], ["contract_violation", "unreachable"],
    ["internal_error", "unavailable"], ["service_unavailable", "unavailable"]
  ] as const)("port error %s → %s", async (kind, state) => {
    const port = { origin: "api", getHealth: () => Promise.resolve(failure(kind)) } as unknown as ResultsPort;
    expect(await createHealthService(port).status()).toEqual({ state, origin: "api" });
  });
});
