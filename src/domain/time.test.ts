import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, formatTime, isCalendarDate, todayIn, zonedToUtcIso } from "./time";
import { validateFilters } from "./historyFilters";
import { parseDrawId } from "./drawId";

describe("time", () => {
  it("validates real calendar dates", () => {
    expect(isCalendarDate("2026-02-28")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2026-2-3")).toBe(false);
  });
  it("computes today in the draw's time zone", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-12-09T19:00:00Z"))).toBe("2026-12-10");
  });
  it("converts local draw time to UTC", () => {
    expect(zonedToUtcIso("2026-11-26", "13:00", "Asia/Kolkata")).toBe("2026-11-26T07:30:00Z");
  });
  it("does date arithmetic across months", () => {
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
    expect(dayOfWeek("2026-12-13")).toBe(0);
  });
  it("shows UTC instants in the draw's zone", () => {
    expect(formatTime("2026-11-26T07:30:00Z", "Asia/Kolkata")).toMatch(/1:00\s?pm/i);
  });
});

describe("filters and ids", () => {
  it("rejects from after to and impossible dates", () => {
    expect(validateFilters({ from: "2026-12-10", to: "2026-12-01" }).to).toBeTruthy();
    expect(validateFilters({ from: "2026-02-31" }).from).toBeTruthy();
    expect(validateFilters({ from: "2026-12-01", to: "2026-12-01" })).toEqual({});
  });
  it("parses draw ids", () => {
    expect(parseDrawId("nl-dear-8pm:2026-11-26")).toEqual({ definitionId: "nl-dear-8pm", date: "2026-11-26" });
    expect(parseDrawId("nl-dear-8pm:2026-11-31")).toBeNull();
    expect(parseDrawId("NL:2026-11-26")).toBeNull();
  });
});
