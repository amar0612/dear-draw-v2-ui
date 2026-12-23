import { describe, expect, it } from "vitest";
import { makeResult } from "../test/fixtures";
import { consecutiveRepeats, entryStats, isFourDigit, longestStreaks, topEntries, lastDigitCounts } from "./insights";
import { heatColor, HEAT_STEPS } from "./heat";
import { normaliseEntry } from "./numberHistory";

const r = (date: string, entries: string[], def = "nl-dear-1pm") =>
  makeResult({ draw_id: `${def}:${date}`, draw_date: date, tiers: [{ id: "fifth", label: "5th prize", ordered: false, entries }] });

const results = [
  r("2026-12-05", ["1111", "2222", "3333"]),
  r("2026-12-04", ["1111", "2222"]),
  r("2026-12-03", ["1111", "4444"]),
  r("2026-12-02", ["9999"]),
  r("2026-12-04", ["1111"], "nl-dear-8pm")
];

describe("insights", () => {
  it("counts appearances and builds the 4-digit grid", () => {
    const stats = entryStats(results);
    expect(stats.get("1111")).toMatchObject({ count: 4, lastDate: "2026-12-05", tiers: ["5th prize"] });
    expect(topEntries(stats, isFourDigit, 2).map((s) => s.entry)).toEqual(["1111", "2222"]);
  });

  it("finds back-to-back repeats within the same draw only", () => {
    const reps = consecutiveRepeats(results).map((x) => `${x.entry}@${x.current.draw_date}`);
    expect(reps).toEqual(["1111@2026-12-05", "2222@2026-12-05", "1111@2026-12-04"]);
  });

  it("finds the longest consecutive runs", () => {
    expect(longestStreaks(results, 3)).toEqual([
      { entry: "1111", drawName: "Nagaland Dear 1 PM", length: 3, from: "2026-12-03", to: "2026-12-05" },
      { entry: "2222", drawName: "Nagaland Dear 1 PM", length: 2, from: "2026-12-04", to: "2026-12-05" }
    ]);
  });

  it("maps counts to sequential steps and caps at the last", () => {
    expect(heatColor(0)).toBe(HEAT_STEPS[0]);
    expect(heatColor(99)).toBe(HEAT_STEPS[4]);
  });

  it("normalises typed entries", () => {
    expect(normaliseEntry("  67z   98148 ")).toBe("67Z 98148");
  });
});

describe("lastDigitCounts", () => {
  it("counts each number once, leaving out a tier that only repeats the headline", () => {
    const tier = (id: string, entries: string[]) => ({ id, label: id, ordered: false, entries });
    const result = { tiers: [tier("1", ["37Y 81111"]), tier("c", ["81111"]), tier("2", ["10734", "26620"]), tier("3", ["0714"])] } as unknown as Parameters<typeof lastDigitCounts>[0][number];
    expect(lastDigitCounts([result])).toEqual([1, 1, 0, 0, 2, 0, 0, 0, 0, 0]);
  });
});
