import { describe, expect, it } from "vitest";
import { makeResult } from "../test/fixtures";
import { buildHitIndex, endingKey, levelsByRank, pastHits, tierWeight, warmthOf } from "./warmth";

const tiers = (first: string, mid: string[], last: string[]) => [
  { id: "first", label: "1st prize", ordered: false, entries: [first] },
  { id: "mid", label: "Mid tier", ordered: false, entries: mid },
  { id: "last", label: "Last tier", ordered: false, entries: last }
];

describe("warmth", () => {
  it("keys entries on their last four digits", () => {
    expect(endingKey("67Z 98148")).toBe("8148");
    expect(endingKey("98148")).toBe("8148");
    expect(endingKey("8148")).toBe("8148");
    expect(endingKey("148")).toBeNull();
  });

  it("weights the headline tier highest", () => {
    expect(tierWeight(0, 3)).toBe(5);
    expect(tierWeight(2, 3)).toBe(1);
    expect(tierWeight(1, 3)).toBe(3);
  });

  it("only counts earlier draws and marks a past 1st prize as fire", () => {
    const old = makeResult({ draw_id: "nl-dear-1pm:2026-12-01", scheduled_at: "2026-12-01T07:30:00Z", tiers: tiers("10A 98148", ["5555"], ["1111"]) });
    const mid = makeResult({ draw_id: "nl-dear-8pm:2026-12-05", scheduled_at: "2026-12-05T14:30:00Z", tiers: tiers("20B 00001", ["0002"], ["8148", "5555"]) });
    const current = makeResult({ draw_id: "nl-dear-1pm:2026-12-09", scheduled_at: "2026-12-09T07:30:00Z", tiers: tiers("30C 77777", ["8148"], ["5555", "9999"]) });
    const later = makeResult({ draw_id: "nl-dear-1pm:2026-12-10", scheduled_at: "2026-12-10T07:30:00Z", tiers: tiers("40D 19999", ["0003"], ["0004"]) });
    const index = buildHitIndex([later, current, mid, old]);

    const h8148 = pastHits(index, "8148", current);
    expect(h8148.map((h) => [h.result.draw_id, h.tierLabel, h.entry])).toEqual([
      ["nl-dear-8pm:2026-12-05", "Last tier", "8148"],
      ["nl-dear-1pm:2026-12-01", "1st prize", "10A 98148"]
    ]);
    expect(warmthOf(h8148)).toEqual({ level: 3, score: 6, fire: true });

    const h5555 = pastHits(index, "5555", current);
    expect(warmthOf(h5555)).toEqual({ level: 2, score: 4, fire: false });

    // A later result is never counted, and the current draw never counts itself.
    expect(pastHits(index, "9999", current)).toEqual([]);
    expect(warmthOf([])).toEqual({ level: 0, score: 0, fire: false });
  });
});

describe("levelsByRank", () => {
  it("ranks within the sheet, keeps zero cold and never makes a higher score cooler", () => {
    const scores = [0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 20];
    const levels = levelsByRank(scores);
    expect(levels[0]).toBe(0);
    expect(levels[1]).toBe(1);
    expect(levels[1]).toBe(levels[2]);
    expect(levels.at(-1)).toBe(4);
    for (let i = 1; i < scores.length; i++) expect(levels[i]!).toBeGreaterThanOrEqual(levels[i - 1]!);
    expect(levelsByRank([3])).toEqual([4]);
    expect(levelsByRank([0, 0])).toEqual([0, 0]);
  });
});
