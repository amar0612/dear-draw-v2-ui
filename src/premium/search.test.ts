import { describe, expect, it } from "vitest";
import { canSee, parseNumberQuery, searchNumber, type Access } from "./availability";
import { FREE_RADIUS_KM, WORLD_KM, type Pt } from "./geo";
import type { StockBatch } from "./receipt";
import type { Shop } from "./world";
import { buildWorld } from "./world";
import { buildZones, zoneOf } from "./zones";

const batch = (over: Partial<StockBatch>): StockBatch => ({ id: "b", slot: "1pm", code: "M5", perNumber: 5, drawDate: "2026-12-14", series: "78G", from: 54650, to: 54699, qty: 250, sold: [], ...over });
const shop = (id: string, loc: Pt, batches: StockBatch[]): Shop => ({ id, name: id, phone: "", loc, updatedMinutesAgo: 0, batches });

describe("zones", () => {
  it("are small where shops are dense and large where they are sparse, and cover every shop once", () => {
    const shops = buildWorld(["2026-12-14"]);
    const zones = buildZones(shops.map((s) => s.loc));
    for (const s of shops) expect(zones.filter((z) => s.loc.x >= z.x && s.loc.x < z.x + z.size && s.loc.y >= z.y && s.loc.y < z.y + z.size)).toHaveLength(1);
    const sizes = zones.map((z) => z.size);
    expect(Math.min(...sizes)).toBeLessThan(Math.max(...sizes) / 3);
    const area = zones.reduce((a, z) => a + z.size * z.size, 0);
    expect(area).toBeCloseTo(WORLD_KM * WORLD_KM);
  });
});

describe("visibility", () => {
  const zones = buildZones([{ x: 1, y: 1 }]);
  const near = shop("near", { x: 10, y: 10 }, []);
  const far = shop("far", { x: 50, y: 50 }, []);
  const base: Access = { home: { x: 10 + FREE_RADIUS_KM - 0.1, y: 10 }, unlocked: new Set(), statePass: false };
  it("shows shops inside the free circle only, until a zone or pass opens more", () => {
    expect(canSee(near, zoneOf(zones, near.loc), base)).toBe(true);
    expect(canSee(far, zoneOf(zones, far.loc), base)).toBe(false);
    const z = zoneOf(zones, far.loc);
    expect(canSee(far, z, { ...base, unlocked: new Set([z?.id ?? ""]) })).toBe(true);
    expect(canSee(far, z, { ...base, statePass: true })).toBe(true);
  });
});

describe("number search", () => {
  const home = { x: 10, y: 10 };
  const shops = [
    shop("near", { x: 11, y: 10 }, [batch({ id: "n1", sold: [54660] })]),
    shop("far", { x: 50, y: 50 }, [batch({ id: "f1", series: "12A", from: 54660, to: 54660, perNumber: 200, qty: 200 })]),
    shop("other", { x: 12, y: 12 }, [batch({ id: "o1", slot: "8pm" })])
  ];
  const zones = buildZones(shops.map((s) => s.loc));
  const access: Access = { home, unlocked: new Set(), statePass: false };
  const q = (s: string) => parseNumberQuery(s) ?? { num: -1, series: null };

  it("reads a number with or without its series", () => {
    expect(parseNumberQuery("54650")).toEqual({ num: 54650, series: null });
    expect(parseNumberQuery("78g 54650")).toEqual({ num: 54650, series: "78G" });
    expect(parseNumberQuery("5465")).toBeNull();
  });

  it("lists visible shops, and counts matches in locked zones without naming them", () => {
    const r = searchNumber(shops, zones, q("54670"), "1pm", "2026-12-14", access);
    expect(r.exact.map((m) => m.shop.id)).toEqual(["near"]);
    expect(r.locked).toHaveLength(0);
    const r2 = searchNumber(shops, zones, q("54660"), "1pm", "2026-12-14", access);
    // 54660 is sold out nearby; only the far shop has it.
    expect(r2.exact).toHaveLength(0);
    expect(r2.locked).toEqual([{ zone: zoneOf(zones, { x: 50, y: 50 }), shops: 1 }]);
    expect(r2.nearby).toHaveLength(0);
  });

  it("suggests the closest numbers within ±100 when nobody has it, one row per batch", () => {
    const r = searchNumber(shops, zones, q("54740"), "1pm", "2026-12-14", access);
    expect(r.exact).toHaveLength(0);
    expect(r.nearby[0]).toMatchObject({ num: 54699, diff: -41, visible: true });
    expect(r.nearby.filter((m) => m.shop.id === "near")).toHaveLength(1);
    expect(r.nearby[0]?.more).toBeGreaterThan(0);
    expect(searchNumber(shops, zones, q("60000"), "1pm", "2026-12-14", access).nearby).toHaveLength(0);
  });

  it("respects the draw and the series", () => {
    expect(searchNumber(shops, zones, q("54670"), "6pm", "2026-12-14", access).exact).toHaveLength(0);
    expect(searchNumber(shops, zones, q("99Z 54670"), "1pm", "2026-12-14", access).exact).toHaveLength(0);
    expect(searchNumber(shops, zones, q("78G 54670"), "1pm", "2026-12-14", access).exact).toHaveLength(1);
  });
});
