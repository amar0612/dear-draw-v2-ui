import { describe, expect, it } from "vitest";
import { sectionAt } from "./useReading";

const cards = (scrolled: number) => [["first", 500], ["first", 800], ["second", 1000], ["third", 1250], ["fifth", 1500]].map(([id, top]) => ({ id: String(id), top: Number(top) - scrolled }));

describe("the tab for the prize being read", () => {
  it("starts on the first prize, before its card has reached the reading line", () => {
    expect(sectionAt(cards(0), 300)).toBe("first");
  });
  it("follows the cards down and goes back to the first on the way up", () => {
    expect([250, 550, 750, 1000, 3000].map((y) => sectionAt(cards(y), 300))).toEqual(["first", "first", "second", "third", "fifth"]);
    expect([750, 550, 0].map((y) => sectionAt(cards(y), 300))).toEqual(["second", "first", "first"]);
  });
  it("copes with a result without prizes", () => expect(sectionAt([], 300)).toBeUndefined());
});
