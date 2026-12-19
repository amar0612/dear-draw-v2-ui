/**
 * Draw definitions as the backend registry has them, and fictional sources.
 *
 * Mirrors `packages/domain/src/registry/nagaland.ts` in amar0612/dear-draw-v2
 * at cb8ed61 (read only): the 1 PM and 8 PM Nagaland Dear draws run daily at
 * 13:00 and 20:00 Asia/Kolkata from 2026-11-13; the historical 6 PM draw is
 * PAUSED with NO schedule. Never add a schedule, a definition or a real source
 * name here that the backend registry does not establish
 * (docs/API_INTEGRATION.md §5).
 */
import type { WireDefinition, WireSource } from "./types";

export const ESTABLISHED_FROM = "2026-11-13";
const DAILY = [0, 1, 2, 3, 4, 5, 6];
const NAGALAND = { code: "NL", name: "Nagaland" } as const;

export const DEFINITIONS: readonly WireDefinition[] = [
  {
    id: "nl-dear-1pm", state: { ...NAGALAND }, lottery: "Dear", name: "Nagaland Dear 1 PM", time_zone: "Asia/Kolkata",
    status: "active", schedule: { local_time: "13:00", days_of_week: [...DAILY], effective_from: ESTABLISHED_FROM }
  },
  {
    id: "nl-dear-8pm", state: { ...NAGALAND }, lottery: "Dear", name: "Nagaland Dear 8 PM", time_zone: "Asia/Kolkata",
    status: "active", schedule: { local_time: "20:00", days_of_week: [...DAILY], effective_from: ESTABLISHED_FROM }
  },
  {
    // Paused, no established schedule: no time, weekdays or dates are asserted.
    id: "nl-dear-6pm", state: { ...NAGALAND }, lottery: "Dear", name: "Nagaland Dear 6 PM (historical)", time_zone: "Asia/Kolkata",
    status: "paused", schedule: null
  }
];

/** Fictional sources. Names say they are synthetic; no real source is named. */
export const MOCK_SOURCES = {
  official: { id: "mock-official", name: "Mock official source (synthetic)", authority: "official", medium: "pdf" },
  secondary: { id: "mock-secondary", name: "Mock secondary source (synthetic)", authority: "secondary", medium: "api" },
  operator: { id: "mock-operator", name: "Mock operator record (synthetic)", authority: "internal", medium: "manual" }
} as const satisfies Record<string, WireSource>;
