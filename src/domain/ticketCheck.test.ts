import { describe, expect, it } from "vitest";
import type { Result } from "../api/types";
import { checkTicket, parseTicket } from "./ticketCheck";

const result = (draw_id: string, tiers: [string, string[]][]): Result =>
  ({ draw_id, definition_id: "nl-dear-8pm", draw_date: "2026-12-19", verification: "verified", tiers: tiers.map(([id, entries]) => ({ id, label: id, entries })) }) as unknown as Result;

const r = result("nl-dear-8pm-2026-12-19", [
  ["first", ["67Z 98148"]],
  ["second", ["12345"]],
  ["third", ["4321"]]
]);

describe("check my ticket", () => {
  it("needs a 5-digit number, series optional", () => {
    expect(parseTicket("67z 98148")).toEqual({ series: "67Z", number: "98148" });
    expect(parseTicket("98148")).toEqual({ series: null, number: "98148" });
    expect(parseTicket("8148")).toBeNull();
    expect(checkTicket("abc", [r])).toBeNull();
  });
  it("finds the 1st prize only with the right series", () => {
    expect(checkTicket("67Z 98148", [r])?.[0]?.wins[0]?.tierId).toBe("first");
    expect(checkTicket("12A 98148", [r])?.[0]?.wins[0]?.tierId).toBe("consolation");
  });
  it("says the series decides when none was typed", () => {
    const hit = checkTicket("98148", [r])?.[0];
    expect(hit?.seriesDecides).toBe(true);
  });
  it("applies 2nd and last-4-digit prizes", () => {
    expect(checkTicket("12345", [r])?.[0]?.wins[0]?.tierId).toBe("second");
    expect(checkTicket("54321", [r])?.[0]?.wins[0]?.tierId).toBe("third");
    expect(checkTicket("11111", [r])).toEqual([]);
  });
});
