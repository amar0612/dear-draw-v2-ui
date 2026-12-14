import { describe, expect, it } from "vitest";
import { MOCK_DEFINITIONS } from "../api/mock/dataset";
import { countByTier, findEntryHits } from "./numberHistory";
import { nextScheduled, previousScheduled, soonest, splitDuration } from "./schedule";
import { makeResult } from "../test/fixtures";

const [pm1, pm6, pm8] = MOCK_DEFINITIONS as [typeof MOCK_DEFINITIONS[0], typeof MOCK_DEFINITIONS[0], typeof MOCK_DEFINITIONS[0]];
const paused = { ...pm6, status: "paused" as const, schedule: null };

describe("schedule", () => {
  const at = new Date("2026-12-10T10:00:00Z"); // 15:30 IST

  it("finds the next and previous scheduled instants in the draw's time zone", () => {
    expect(nextScheduled(pm8, at)?.at).toBe("2026-12-10T14:30:00Z");
    expect(nextScheduled(pm1, at)?.at).toBe("2026-12-11T07:30:00Z");
    expect(previousScheduled(pm1, at)?.at).toBe("2026-12-10T07:30:00Z");
    expect(soonest([pm1, pm8], at)?.drawId).toBe("nl-dear-8pm:2026-12-10");
    expect(nextScheduled(pm6, at)?.at).toBe("2026-12-10T12:30:00Z");
    expect(soonest([pm1, pm6, pm8], at)?.drawId).toBe("nl-dear-6pm:2026-12-10");
  });

  it("has nothing to count down to without a schedule or when paused", () => {
    expect(nextScheduled(paused, at)).toBeNull();
  });

  it("does not schedule before effective_from", () => {
    expect(previousScheduled(pm1, new Date("2026-11-13T05:00:00Z"))).toBeNull();
  });

  it("formats durations and never goes negative", () => {
    expect(splitDuration(3_723_000)).toEqual({ h: "01", m: "02", s: "03" });
    expect(splitDuration(-5000)).toEqual({ h: "00", m: "00", s: "00" });
  });
});

describe("number history", () => {
  it("matches exact entries only and keeps positions for ordered tiers", () => {
    const r = makeResult();
    expect(findEntryHits([r], "1111")).toEqual([{ result: r, tierId: "zeta", tierLabel: "Zeta tier", tierIndex: 1, position: 2 }]);
    expect(findEntryHits([r], "22222")).toEqual([]); // part of "11Q 22222", not an exact entry
    expect(countByTier(findEntryHits([r, r], "3333"))).toEqual([{ label: "Alpha tier", count: 2 }]);
  });
});
