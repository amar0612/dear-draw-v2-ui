import { calendarDateInZone, describeDrawDay, mayPresentAsCurrent } from "./drawDay";

const IST = "Asia/Kolkata";
// 14 Dec 2026, 10:00 IST: the mock "today" as a real clock reading.
const onMockToday = new Date("2026-12-14T04:30:00Z");

describe("draw day labels", () => {
  it("never calls a mock fixture today or yesterday, even when the clock matches its date", () => {
    for (const drawDate of ["2026-12-14", "2026-12-13"]) {
      expect(describeDrawDay({ origin: "mock", drawDate, timeZone: IST }, onMockToday)).toEqual({ kind: "fixture", date: drawDate });
    }
    expect(mayPresentAsCurrent({ origin: "mock" })).toBe(false);
  });

  it("labels API data relative to the real date in the draw's time zone", () => {
    expect(describeDrawDay({ origin: "api", drawDate: "2026-12-14", timeZone: IST }, onMockToday).kind).toBe("today");
    expect(describeDrawDay({ origin: "api", drawDate: "2026-12-13", timeZone: IST }, onMockToday).kind).toBe("yesterday");
    expect(describeDrawDay({ origin: "api", drawDate: "2026-12-01", timeZone: IST }, onMockToday).kind).toBe("date");
    expect(mayPresentAsCurrent({ origin: "api" })).toBe(true);
  });

  it("uses the draw's time zone, not UTC: 19:00 UTC on the 13th is already the 14th in India", () => {
    expect(calendarDateInZone(new Date("2026-12-13T19:00:00Z"), IST)).toBe("2026-12-14");
    expect(describeDrawDay({ origin: "api", drawDate: "2026-12-14", timeZone: IST }, new Date("2026-12-13T19:00:00Z")).kind).toBe("today");
  });

  it("handles month and year boundaries", () => {
    expect(describeDrawDay({ origin: "api", drawDate: "2026-12-31", timeZone: IST }, new Date("2027-01-01T06:00:00Z")).kind).toBe("yesterday");
  });
});
