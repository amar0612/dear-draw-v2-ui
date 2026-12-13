import { describe, expect, it } from "vitest";
import { makeResult } from "../test/fixtures";
import { parseSheetQuery, searchSheet } from "./sheetSearch";
import type { Result } from "../api/types";

const sheet: Result = {
  ...makeResult(),
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] },
    { id: "second", label: "2nd prize", ordered: false, entries: ["12345", "98100"] },
    { id: "fifth", label: "5th prize", ordered: false, entries: ["8148", "8190", "0003", "9990"] }
  ]
};

describe("sheet search", () => {
  it("parses a number with or without a series", () => {
    expect(parseSheetQuery(" 67z  98148 ")).toEqual({ series: "67Z", number: "98148" });
    expect(parseSheetQuery("67Z98148")).toEqual({ series: "67Z", number: "98148" });
    expect(parseSheetQuery("8148")).toEqual({ series: null, number: "8148" });
    expect(parseSheetQuery("148")).toBeNull();
    expect(parseSheetQuery("abc")).toBeNull();
  });

  it("finds every tier whose entry the typed number ends with", () => {
    const r = searchSheet(sheet, "67Z 98148")!;
    expect(r.hits.map((h) => [h.tierLabel, h.entry, h.series, h.partial])).toEqual([
      ["1st prize", "67Z 98148", "match", false],
      ["5th prize", "8148", null, false]
    ]);
    expect(r.near.map((n) => n.entry)).toEqual(["8190", "98100"]);
  });

  it("never counts a different series or a shorter number as a hit", () => {
    const s = searchSheet(sheet, "11A 98148")!;
    expect(s.hits.map((h) => h.entry)).toEqual(["8148"]);
    expect(s.related.map((h) => [h.entry, h.series])).toEqual([["67Z 98148", "differs"]]);
    const p = searchSheet(sheet, "8148")!;
    expect(p.hits.map((h) => h.entry)).toEqual(["8148"]);
    expect(p.related.map((h) => [h.entry, h.partial])).toEqual([["67Z 98148", true]]);
  });

  it("lists entries within 50 either side when nothing matches, nearest first", () => {
    const r = searchSheet(sheet, "98140")!;
    expect(r.hits).toEqual([]);
    expect(r.near.map((n) => [n.entry, n.diff])).toEqual([
      ["67Z 98148", 8],
      ["8148", 8],
      ["98100", -40],
      ["8190", 50]
    ]);
  });

  it("does not wrap around 0000/9999", () => {
    expect(searchSheet(sheet, "0010")!.near.map((n) => n.entry)).toEqual(["0003"]);
  });
});
