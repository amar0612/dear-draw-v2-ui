import { describe, expect, it } from "vitest";
import { cleanReceipt, findPaper, findSlope, isSideways, toGray, turn, type Gray } from "./receiptImage";

/** Paper on a dark table, with rows of tall marks like printed digits. */
function photo(slope = 0): Gray {
  const g: Gray = { w: 900, h: 1200, px: new Uint8ClampedArray(900 * 1200).fill(50) };
  for (let y = 100; y < 1100; y++) for (let x = 150; x < 750; x++) g.px[y * g.w + x] = 220;
  for (let row = 0; row < 26; row++) for (let c = 0; c < 36; c++) for (let j = 0; j < 14; j++) for (let i = 0; i < 7; i++) {
    const x = 190 + c * 14 + i;
    const y = Math.round(150 + row * 34 + j + (x - 450) * slope);
    if (c % 7 !== 6) g.px[y * g.w + x] = 90;
  }
  return g;
}

describe("cleaning a receipt photo", () => {
  it("finds the paper on the table", () => {
    const p = findPaper(photo());
    expect(p?.x0).toBeGreaterThan(130); expect(p?.x1).toBeLessThan(770);
    expect(p?.y0).toBeGreaterThan(80); expect(p?.y1).toBeLessThan(1120);
  });
  it("measures how far the lines are tilted", () => {
    expect(findSlope(photo(0.06))).toBeCloseTo(0.06, 1);
    expect(Math.abs(findSlope(photo()))).toBeLessThan(0.006);
  });
  it("knows a sideways photo, and leaves lines level with the table gone", () => {
    const flat = cleanReceipt(photo(0.05));
    expect(flat.w).toBe(1500);
    expect(Math.abs(findSlope(flat))).toBeLessThan(0.01);
    expect(isSideways(flat)).toBe(false);
    expect(isSideways(turn(flat, 1))).toBe(true);
    expect(flat.px[0]).toBeGreaterThan(240);
  });
  it("lets a red pen line fade but keeps the print", () => {
    expect([...toGray(new Uint8ClampedArray([190, 40, 60, 255, 90, 88, 85, 255]), 2, 1).px]).toEqual([190, 90]);
  });
});
