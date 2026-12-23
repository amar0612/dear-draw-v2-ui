import { describe, expect, it } from "vitest";
import { MOCK_DEFINITIONS } from "../api/mock/dataset";
import type { Result } from "../api/types";
import { makeResult } from "../test/fixtures";
import { deleteAt, normaliseSaved, remainingShare, savedAlert, tally, unannounced, windowDraws, windowEnd, type SavedNumber } from "./saved";

const all = MOCK_DEFINITIONS.filter((d) => d.status === "active");
// Most cases use the 1 PM and 8 PM draws only; the 6 PM draw is checked separately.
const defs = all.filter((d) => d.id !== "sk-dear-6pm");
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

  it("counts down at most 48 hours from saving; next draw lasts until its result is due", () => {
    expect(windowEnd(NOW, "2d", defs)!.toISOString()).toBe("2026-12-12T10:00:00.000Z");
    expect(windowEnd(NOW, "1d", defs)!.toISOString()).toBe("2026-12-11T10:00:00.000Z");
    expect(windowEnd(NOW, "next", defs)!.toISOString()).toBe("2026-12-10T17:30:00.000Z"); // 8 PM IST + 3 h
    expect(windowEnd(NOW, "next", defs.filter((d) => d.id === "nl-dear-1pm"))!.toISOString()).toBe("2026-12-11T10:30:00.000Z");
    expect(windowEnd(NOW, "next", all)!.toISOString()).toBe("2026-12-10T15:30:00.000Z"); // 6 PM IST + 3 h
  });

  it("tallies the chosen draws whose result is due before it is deleted", () => {
    // Saved 15:30 IST on 10 Dec for 2 days: deleted 15:30 IST on 12 Dec, so 12 Dec 1 PM (result due 16:00) is left out.
    expect(windowDraws(saved(), defs).map((d) => d.drawId)).toEqual([
      "nl-dear-8pm:2026-12-10", "nl-dear-1pm:2026-12-11", "nl-dear-8pm:2026-12-11"
    ]);
    expect(windowDraws(saved(), all).map((d) => d.drawId)).toEqual([
      "sk-dear-6pm:2026-12-10", "nl-dear-8pm:2026-12-10", "nl-dear-1pm:2026-12-11", "sk-dear-6pm:2026-12-11", "nl-dear-8pm:2026-12-11"
    ]);
    expect(windowDraws(saved({ draws: "nl-dear-8pm" }), defs).map((d) => d.drawId)).toEqual(["nl-dear-8pm:2026-12-10", "nl-dear-8pm:2026-12-11"]);
  });

  it("marks each draw waiting, due, hit or miss", () => {
    const results = new Map([
      ["nl-dear-8pm:2026-12-10", resultFor("nl-dear-8pm:2026-12-10", ["8148"])],
      ["nl-dear-1pm:2026-12-11", resultFor("nl-dear-1pm:2026-12-11", ["8100", "4444"])]
    ]);
    const rows = tally(saved(), defs, results, at("2026-12-11T15:00:00Z"));
    expect(rows.map((r) => r.kind)).toEqual(["hit", "miss", "due"]);
    expect(rows[0]!.kind === "hit" && rows[0]!.hits.map((h) => h.tierLabel)).toEqual(["5th prize"]);
    expect(rows[1]!.kind === "miss" && rows[1]!.near.map((n) => [n.entry, n.diff])).toEqual([["8100", -48]]);
    expect(tally(saved(), defs, new Map(), NOW).map((r) => r.kind)).toEqual(["waiting", "waiting", "waiting"]);
  });

  it("is deleted exactly when the countdown ends, never past 48 hours", () => {
    expect(deleteAt(saved())).toBe(Date.parse("2026-12-12T10:00:00Z"));
    expect(deleteAt(saved({ until: "2026-12-20T10:00:00.000Z" }))).toBe(Date.parse("2026-12-12T10:00:00Z"));
    expect(remainingShare(saved(), at("2026-12-11T10:00:00Z"))).toBe(0.5);
    expect(remainingShare(saved(), at("2026-12-13T10:00:00Z"))).toBe(0);
  });

  it("announces each result once, with hits first in the title", () => {
    const r = resultFor("nl-dear-8pm:2026-12-10", ["8148"], { draw_name: "Nagaland Dear 8 PM" });
    const results = new Map([[r.draw_id, r]]);
    const a = saved();
    const b = saved({ id: "b", value: "1234", store: "Lucky Centre" });
    const rows = [a, b].map((item) => ({ item, row: unannounced(item, tally(item, defs, results, at("2026-12-10T16:00:00Z")))[0]! }));
    const msg = savedAlert(r, rows);
    expect(msg.title).toBe("Dear 8 PM: 1 saved number hit");
    expect(msg.body).toContain("8148: HIT · 5th prize");
    expect(msg.body).toContain("1234 (Lucky Centre): not on this result");
    expect(msg.body).toContain("Provisional result");
    expect(unannounced({ ...a, notified: [r.draw_id] }, tally(a, defs, results, NOW))).toEqual([]);
  });
});
