import { describe, expect, it } from "vitest";
import { arrive, type Visit } from "./myPlace";

const H = 3_600_000;
const go = (stops: [x: number, hours: number][]) => {
  let visits: Visit[] = [];
  return stops.map(([x, h]) => { const r = arrive(visits, { x, y: 50 }, h * H); visits = r.visits; return r.hold?.reason ?? "ok"; });
};

describe("the customer's own place", () => {
  it("is free around each of three areas in a day, and theirs again the next day", () => {
    expect(go([[10, 100], [13, 100.1], [30, 101], [50, 102], [70, 103], [31, 104], [70, 124.2]])).toEqual(["ok", "ok", "ok", "ok", "areas", "ok", "ok"]);
  });
  it("stays shut after a trip nobody could make, until it was possible", () => {
    expect(go([[10, 100], [80, 100.1], [80, 100.5]])).toEqual(["ok", "jump", "ok"]);
    const r = arrive([{ x: 10, y: 50, at: 100 * H }], { x: 91, y: 50 }, 100 * H + 1000);
    expect(r.hold?.until).toBe(100.5 * H);   // 75 km past the area, at 150 km an hour
  });
  it("keeps only a rough place, and forgets it after a day", () => {
    expect(arrive([{ x: 90, y: 90, at: 0 }], { x: 74.712, y: 30.348 }, 25 * H).visits).toEqual([{ x: 75, y: 30, at: 25 * H }]);
  });
});
