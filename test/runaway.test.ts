import { describe, expect, it } from "vitest";
import { edgeDistance, flee } from "../src/lib/runaway";

const base = { offset: { x: 0, y: 0 }, range: { x: 100, y: 6 }, half: { x: 66, y: 21 }, radius: 70, strength: 1 };

describe("flee", () => {
  it("stays put when the pointer is far away", () => {
    expect(flee({ ...base, pointer: { x: 0, y: 300 } })).toEqual({ x: 0, y: 0 });
  });

  it("moves away from a pointer approaching from the left", () => {
    const next = flee({ ...base, pointer: { x: -100, y: 0 } });
    expect(next.x).toBeGreaterThan(0);
  });

  it("never leaves the dock", () => {
    for (let px = -200; px <= 200; px += 7) {
      for (let py = -80; py <= 80; py += 9) {
        const n = flee({ ...base, offset: { x: 90, y: 0 }, pointer: { x: px, y: py } });
        expect(Math.abs(n.x)).toBeLessThanOrEqual(100);
        expect(Math.abs(n.y)).toBeLessThanOrEqual(6);
      }
    }
  });

  it("slips to the other side when cornered", () => {
    const n = flee({ ...base, offset: { x: 100, y: 0 }, pointer: { x: 40, y: 0 } });
    expect(n.x).toBeLessThan(0);
  });

  it("goes home and stands still at strength 0", () => {
    expect(flee({ ...base, strength: 0, offset: { x: 50, y: 3 }, pointer: { x: 50, y: 0 } })).toEqual({ x: 0, y: 0 });
  });

  it("measures distance to the button edge", () => {
    expect(edgeDistance({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 10 })).toBe(0);
    expect(edgeDistance({ x: 13, y: 14 }, { x: 0, y: 0 }, { x: 10, y: 10 })).toBe(5);
  });
});
