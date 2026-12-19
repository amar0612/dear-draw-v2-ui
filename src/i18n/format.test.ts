import { formatCalendarDate, formatCount, formatDateTimeInZone, formatINR, formatTimeInZone } from "./format";

describe("formatters", () => {
  it("formats rupees with Indian digit grouping", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
    expect(formatINR(0)).toBe("₹0");
    expect(formatINR(6.5)).toBe("₹6.5");
  });

  it("groups counts the Indian way", () => {
    expect(formatCount(100000)).toBe("1,00,000");
  });

  it("shows a UTC instant in the draw's time zone with an explicit label", () => {
    expect(formatDateTimeInZone("2026-11-26T07:30:00Z", "Asia/Kolkata")).toMatch(/26 Nov 2026.*1:00\s?pm.*IST/i);
    expect(formatTimeInZone("2026-11-26T14:30:00Z", "Asia/Kolkata")).toMatch(/8:00\s?pm.*IST/i);
  });

  it("formats a local calendar date without shifting it", () => {
    expect(formatCalendarDate("2026-11-26")).toBe("26 Nov 2026");
    expect(() => formatCalendarDate("26/11/2026")).toThrow(RangeError);
  });

  it("rejects invalid instants instead of showing 'Invalid Date'", () => {
    expect(() => formatDateTimeInZone("not a date", "Asia/Kolkata")).toThrow(RangeError);
  });
});
