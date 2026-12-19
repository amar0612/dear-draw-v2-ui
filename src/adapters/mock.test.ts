import { handleMockRequest } from "../../mocks";
import { describeDrawDay, mayPresentAsCurrent } from "../domain/drawDay";
import { MockAdapter, wait } from "./mock";

describe("MockAdapter", () => {
  it("labels every result MOCK_FIXTURE and records the status it simulates", async () => {
    const res = await new MockAdapter().listResults({ limit: 100 });
    if (!res.ok) throw new Error("expected data");
    expect(res.value.items.length).toBeGreaterThan(0);
    for (const r of res.value.items) {
      expect(r).toMatchObject({ origin: "mock", status: "MOCK_FIXTURE" });
      expect(["OFFICIAL_VERIFIED", "PROVISIONAL"]).toContain(r.simulates);
    }
    expect(new Set(res.value.items.map((r) => r.simulates))).toEqual(new Set(["OFFICIAL_VERIFIED", "PROVISIONAL"]));
  });

  it("maps draw states exactly like the HTTP adapter", async () => {
    const mock = new MockAdapter();
    const byId = async (id: string) => {
      const r = await mock.getDraw(id);
      if (!r.ok) throw new Error(id);
      return r.value;
    };
    expect(await byId("nl-dear-1pm:2026-12-10")).toMatchObject({ state: "published", status: "MOCK_FIXTURE", origin: "mock" });
    expect(await byId("nl-dear-8pm:2026-12-13")).toMatchObject({ state: "under_review", status: "QUARANTINED", result: null });
    expect(await byId("nl-dear-1pm:2026-12-12")).toMatchObject({ state: "withheld", status: "QUARANTINED", result: null });
    expect(await byId("nl-dear-8pm:2026-12-14")).toMatchObject({ state: "pending", status: null, result: null });
    expect(await byId("nl-dear-8pm:2026-11-20")).toMatchObject({ state: "missing", result: null });
    expect(await byId("nl-dear-1pm:2026-11-27")).toMatchObject({ state: "cancelled", result: null });
  });

  it("rejects fixtures that are not marked MOCK_FIXTURE", async () => {
    const unmarked = new MockAdapter({ handler: (path) => ({ ...handleMockRequest(path), marker: "OFFICIAL" }) });
    expect(await unmarked.getLatestResults()).toEqual({ ok: false, error: { kind: "contract_violation", status: null } });
    const bare = new MockAdapter({ handler: (path) => handleMockRequest(path).body });
    expect((await bare.getHealth()).ok).toBe(false);
  });

  it("validates fixtures against the contract like real responses", async () => {
    const broken = new MockAdapter({
      handler: (path) => {
        const res = handleMockRequest(path);
        return { ...res, body: { ...(res.body as object), surprise: 1 } };
      }
    });
    expect(await broken.listDrawDefinitions()).toEqual({ ok: false, error: { kind: "contract_violation", status: 200 } });
  });

  it("the 6 PM definition stays paused with no schedule", async () => {
    const defs = await new MockAdapter().listDrawDefinitions();
    expect(defs.ok && defs.value.find((d) => d.id === "nl-dear-6pm")).toMatchObject({ status: "paused", schedule: null, origin: "mock" });
  });

  it("scenarios", async () => {
    const empty = await new MockAdapter({ scenario: "empty" }).getLatestResults();
    expect(empty.ok && empty.value).toEqual([]);
    expect(await new MockAdapter({ scenario: "unavailable" }).getLatestResults()).toEqual({ ok: false, error: { kind: "service_unavailable", status: 503 } });
    expect(await new MockAdapter({ scenario: "error" }).getLatestResults()).toEqual({ ok: false, error: { kind: "internal_error", status: 500 } });
  });

  it("slow scenario waits, and can be aborted", async () => {
    vi.useFakeTimers();
    try {
      const slow = new MockAdapter({ scenario: "slow" });
      let settled = false;
      const p = slow.getHealth().then((r) => { settled = true; return r; });
      await vi.advanceTimersByTimeAsync(2_900);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(200);
      expect((await p).ok).toBe(true);

      const controller = new AbortController();
      const aborted = slow.getHealth(controller.signal);
      controller.abort();
      expect(await aborted).toEqual({ ok: false, error: { kind: "aborted", status: null } });
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects invalid queries before reaching the fixtures", async () => {
    let called = false;
    const m = new MockAdapter({ handler: (path) => { called = true; return handleMockRequest(path); } });
    expect((await m.getDraw("../x")).ok).toBe(false);
    expect(called).toBe(false);
  });

  it("latest mock results can never be presented as today's or current results", async () => {
    const res = await new MockAdapter().getLatestResults();
    if (!res.ok) throw new Error("expected data");
    // Even with the clock set to the fixture date itself.
    const clock = new Date("2026-12-14T06:00:00Z");
    for (const r of res.value) {
      expect(describeDrawDay(r, clock).kind).toBe("fixture");
      expect(mayPresentAsCurrent(r)).toBe(false);
    }
  });
});

describe("wait()", () => {
  function trackedSignal() {
    const controller = new AbortController();
    const add = vi.spyOn(controller.signal, "addEventListener");
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    return { controller, add, remove };
  }

  it("removes its abort listener when the delay completes", async () => {
    vi.useFakeTimers();
    try {
      const { controller, add, remove } = trackedSignal();
      const p = wait(100, controller.signal);
      await vi.advanceTimersByTimeAsync(100);
      expect(await p).toBe(true);
      expect(add).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledWith("abort", add.mock.calls[0]?.[1]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears its timer when aborted", async () => {
    vi.useFakeTimers();
    try {
      const { controller } = trackedSignal();
      const p = wait(100, controller.signal);
      controller.abort();
      expect(await p).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns false at once for an already-aborted signal, without listening or waiting", async () => {
    const { controller, add } = trackedSignal();
    controller.abort();
    expect(await wait(10_000, controller.signal)).toBe(false);
    expect(add).not.toHaveBeenCalled();
  });

  it("many completed calls leave no listeners behind", async () => {
    const { controller, add, remove } = trackedSignal();
    for (let i = 0; i < 5; i++) await wait(1, controller.signal);
    expect(remove).toHaveBeenCalledTimes(add.mock.calls.length);
  });
});
