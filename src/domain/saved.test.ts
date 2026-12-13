import { describe, expect, it } from "vitest";
import { MOCK_DEFINITIONS } from "../api/mock/dataset";
import type { Result } from "../api/types";
import { makeResult } from "../test/fixtures";
import { deleteAt, normaliseSaved, savedAlert, tally, unannounced, windowDraws, windowEnd, type SavedNumber } from "./saved";

const defs = MOCK_DEFINITIONS.filter((d) => d.status === "active");
const at = (iso: string) => new Date(iso);
// 15:30 IST on 10 Dec: the 1 PM draw is done, 8 PM is next.
const NOW = at("2026-12-10T10:00:00Z");

function saved(over: Partial<SavedNumber> = {}): SavedNumber {
  return { id: "a", value: "8148", draws: "both", duration: "2d", savedAt: NOW.toISOString(), until: at("2026-12-12T10:00:00Z").toISOString(), notified: [], ...over };
}
function resultFor(drawId: string, entries: string[], over: Partial<Result> = {}): Result {
  return makeResult({ draw_id: drawId, tiers: [{ id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] }, { id: "fifth", label: "5th prize", ordered: false, entries }], ...over });
}

describe("saved numbers", () => {
  it("normalises what people type", () => {
    expect(normaliseSaved(" 67z98148 ")).toBe("67Z 98148");
    expect(normaliseSaved("8148")).toBe("8148");
    expect(normaliseSaved("81")).toBeNull();
  });

  it("ends the window after the chosen time, or at the next chosen draw", () => {
    expect(windowEnd(NOW, "2d", defs)!.toISOString()).toBe("2026-12-12T10:00:00.000Z");
    expect(windowEnd(NOW, "7d", defs)!.toISOString()).toBe("2026-12-17T10:00:00.000Z");
    expect(windowEnd(NOW, "next", defs)!.toISOString()).toBe("2026-12-10T14:30:00.000Z"); // 8 PM IST
    expect(windowEnd(NOW, "next", defs.filter((d) => d.id === "nl-dear-1pm"))!.toISOString()).toBe("2026-12-11T07:30:00.000Z");
  });

  it("tallies only the chosen draws scheduled after it was saved", () => {
    expect(windowDraws(saved(), defs).map((d) => d.drawId)).toEqual([
      "nl-dear-8pm:2026-12-10", "nl-dear-1pm:2026-12-11", "nl-dear-8pm:2026-12-11", "nl-dear-1pm:2026-12-12"
    ]);
    expect(windowDraws(saved({ draws: "nl-dear-8pm" }), defs).map((d) => d.drawId)).toEqual(["nl-dear-8pm:2026-12-10", "nl-dear-8pm:2026-12-11"]);
  });

  it("marks each draw waiting, due, hit or miss", () => {
    const results = new Map([
      ["nl-dear-8pm:2026-12-10", resultFor("nl-dear-8pm:2026-12-10", ["8148"])],
      ["nl-dear-1pm:2026-12-11", resultFor("nl-dear-1pm:2026-12-11", ["8100", "4444"])]
    ]);
    const rows = tally(saved(), defs, results, at("2026-12-11T15:00:00Z"));
    expect(rows.map((r) => r.kind)).toEqual(["hit", "miss", "due", "waiting"]);
    expect(rows[0]!.kind === "hit" && rows[0]!.hits.map((h) => h.tierLabel)).toEqual(["5th prize"]);
    expect(rows[1]!.kind === "miss" && rows[1]!.near.map((n) => [n.entry, n.diff])).toEqual([["8100", -48]]);
    expect(tally(saved(), defs, new Map(), NOW).map((r) => r.kind)).toEqual(["waiting", "waiting", "waiting", "waiting"]);
  });

  it("deletes after the window, waiting for the last draw's result for up to 3 hours", () => {
    const item = saved();
    const lastDraw = Date.parse("2026-12-12T07:30:00Z");
    const end = Date.parse(item.until);
    expect(deleteAt(item, defs, new Map())).toBe(Math.max(end, lastDraw + 3 * 3600e3));
    const all = new Map(windowDraws(item, defs).map((d) => [d.drawId, resultFor(d.drawId, ["1"])]));
    expect(deleteAt(item, defs, all)).toBe(end);
    const next = saved({ duration: "next", until: "2026-12-10T14:30:00.000Z" });
    expect(deleteAt(next, defs, new Map())).toBe(Date.parse("2026-12-10T17:30:00Z"));
  });

  it("announces each result once, with hits first in the title", () => {
    const r = resultFor("nl-dear-8pm:2026-12-10", ["8148"], { draw_name: "Nagaland Dear 8 PM" });
    const results = new Map([[r.draw_id, r]]);
    const a = saved();
    const b = saved({ id: "b", value: "1234" });
    const rows = [a, b].map((item) => ({ item, row: unannounced(item, tally(item, defs, results, at("2026-12-10T16:00:00Z")))[0]! }));
    const msg = savedAlert(r, rows);
    expect(msg.title).toBe("Dear 8 PM: 1 saved number hit");
    expect(msg.body).toContain("8148: HIT · 5th prize");
    expect(msg.body).toContain("1234: not on this result");
    expect(msg.body).toContain("Provisional result");
    expect(unannounced({ ...a, notified: [r.draw_id] }, tally(a, defs, results, NOW))).toEqual([]);
  });
});
