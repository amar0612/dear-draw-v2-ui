import type { DearDrawApi } from "../api/client";
import type { Draw, DrawDetail, Result } from "../api/types";
import { MOCK_DEFINITIONS } from "../api/mock/dataset";

// Test-only values. Not real results.
export const NOW = new Date("2026-12-10T10:00:00Z"); // 15:30 IST: 1 PM drawn, 8 PM pending

export function makeResult(over: Partial<Result> = {}): Result {
  const draw_id = over.draw_id ?? "nl-dear-1pm:2026-12-09";
  return {
    draw_id, definition_id: draw_id.split(":")[0]!, state: { code: "NL", name: "Nagaland" }, lottery: "Dear", draw_name: "Nagaland Dear 1 PM",
    time_zone: "Asia/Kolkata", draw_date: draw_id.split(":")[1]!, scheduled_at: "2026-12-09T07:30:00Z", verification: "provisional",
    format: { id: "nl-dear-standard", version: 1 },
    tiers: [
      { id: "first", label: "1st prize", ordered: false, entries: ["11Q 22222"] },
      { id: "zeta", label: "Zeta tier", ordered: true, entries: ["9999", "1111"] },
      { id: "alpha", label: "Alpha tier", ordered: false, entries: ["3333"] }
    ],
    provenance: {
      version: 1, payload_hash: "a".repeat(64), verification_level: "single_source", established_at: "2026-12-09T08:00:00Z",
      established_by: "rules", basis_observation_count: 2, sources: [{ id: "s1", name: "Test Source One", authority: "secondary", medium: "api" }]
    },
    ...over
  };
}

/** A stub API whose getDraw returns exactly `detail`, even if it is inconsistent. */
export function stubApi(detail: DrawDetail, extra: Partial<DearDrawApi> = {}): DearDrawApi {
  return {
    getHealth: async () => ({ status: "ok", api_version: "1.0.0", database: "ok" }),
    listDrawDefinitions: async () => ({ data: MOCK_DEFINITIONS }),
    getLatestResults: async () => ({ data: [] }),
    listResults: async () => ({ data: [], page: { limit: 20, next_cursor: null } }),
    getDraw: async () => detail,
    ...extra
  };
}

export function drawOf(state: Draw["state"], draw_id = "nl-dear-1pm:2026-12-09"): Draw {
  return { draw_id, definition_id: draw_id.split(":")[0]!, draw_date: draw_id.split(":")[1]!, scheduled_at: "2026-12-09T07:30:00Z", state };
}
