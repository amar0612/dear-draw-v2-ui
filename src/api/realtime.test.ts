import { afterEach, describe, expect, it, vi } from "vitest";
import { MOCK_DEFINITIONS } from "./mock/dataset";
import { createMockRealtime } from "./mock/mockRealtime";
import { createApiRuntime } from "./config";
import { createMockClient } from "./mock/mockClient";

afterEach(() => vi.useRealTimers());

describe("mock realtime", () => {
  it("announces a draw id when the mock publishes it, and the draw is then published", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T14:29:00Z") }); // 7:59 pm IST
    const clock = () => new Date();
    const events: string[] = [];
    const rt = createMockRealtime({ definitions: MOCK_DEFINITIONS, clock, publishDelayMs: 15_000 });
    const stop = rt.subscribe((e) => events.push(e.draw_id));
    const api = createMockClient({ latencyMs: 0, now: clock, publishDelayMs: 15_000 });
    expect((await api.getDraw("nl-dear-8pm:2026-12-10")).draw.state).toBe("pending");
    await vi.advanceTimersByTimeAsync(60_000 + 15_000 + 500);
    expect(events).toEqual(["nl-dear-8pm:2026-12-10"]);
    expect((await api.getDraw("nl-dear-8pm:2026-12-10")).draw.state).toBe("published");
    stop();
  });

  it("is absent in API mode, so the UI polls", () => {
    expect(createApiRuntime({ VITE_DATA_MODE: "api", VITE_API_BASE_URL: "https://api.example.test" }).realtime).toBeNull();
  });

  it("the live demo puts the next draw a few seconds ahead on its clock", () => {
    const rt = createApiRuntime({}, "live");
    expect(rt.realtime).toBeTruthy();
    const now = rt.clock!();
    const iso = now.toISOString();
    // The mock clock sits ~12 s before the next scheduled 1 PM, 6 PM or 8 PM IST draw.
    const ist = new Date(now.getTime() + 12_000 + 5.5 * 3600e3).toISOString().slice(11, 16);
    expect(["13:00", "18:00", "20:00"]).toContain(ist);
    expect(iso).toMatch(/Z$/);
  });
});
