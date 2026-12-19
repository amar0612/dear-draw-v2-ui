import { describe, expect, it } from "vitest";
import type { StockBatch } from "./receipt";
import { findInStock, nearestInStock } from "./sellerFind";
import { liveBatch, soldShare } from "./live";
import { drawInstant } from "./draws";

const b = (over: Partial<StockBatch> = {}): StockBatch => ({ id: "b1", slot: "8pm", code: "E5", perNumber: 5, drawDate: "2026-12-20", series: "78G", from: 54650, to: 54699, qty: 250, sold: [], ...over });

describe("seller finder", () => {
  it("finds a spoken number in stock, with or without its series", () => {
    expect(findInStock([b()], "54660", null).map((h) => h.num)).toEqual([54660]);
    expect(findInStock([b()], "54660", "78G")).toHaveLength(1);
    expect(findInStock([b()], "54660", "11A")).toHaveLength(0);
  });
  it("matches a short ending", () => {
    expect(findInStock([b()], "660", null).map((h) => h.num)).toEqual([54660]);
  });
  it("suggests the closest unsold numbers within ±100", () => {
    const near = nearestInStock([b({ sold: [54699] })], 54750);
    expect(near.map((h) => h.num)).toEqual([54698, 54697, 54696, 54695, 54694, 54693]);
    expect(nearestInStock([b()], 60000)).toEqual([]);
  });
});

describe("live demo sales", () => {
  it("sells more as the draw gets closer, and never un-sells", () => {
    const batch = b({ id: "x", drawDate: "2026-12-20" });
    const at = drawInstant(batch.drawDate, batch.slot);
    expect(soldShare(at, at - 40 * 3600_000)).toBeCloseTo(0.18);
    const early = liveBatch(batch, at - 24 * 3600_000).sold;
    const late = liveBatch(batch, at - 1 * 3600_000).sold;
    expect(late.length).toBeGreaterThan(early.length);
    expect(early.every((n) => late.includes(n))).toBe(true);
  });
});
