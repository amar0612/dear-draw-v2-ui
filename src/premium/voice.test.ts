import { describe, expect, it } from "vitest";
import { parseSpoken } from "./voice";

describe("parseSpoken", () => {
  it.each([
    ["five four six six zero", "54660", null],
    ["54660", "54660", null],
    ["5 4 6 6 0", "54660", null],
    ["double five four six one", "55461", null],
    ["fifty four six sixty", "54660", null],
    ["number five four oh six two please", "54062", null],
    ["seven eight g five four six six zero", "54660", "78G"],
    ["78G 54660", "54660", "78G"],
    ["triple nine one two", "99912", null],
    ["six two four one", "6241", null]
  ])("%s", (said, digits, series) => {
    expect(parseSpoken(said)).toEqual({ digits, series });
  });

  it("ignores speech without a number", () => {
    expect(parseSpoken("hello do you have tickets")).toBeNull();
  });
});
