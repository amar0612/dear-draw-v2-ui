// SYNTHETIC DATA. Every number produced here is generated from a seeded PRNG.
// None of it is, or is derived from, a real lottery result. Source names are
// deliberately fictional ("Mock ...") so no real publisher is credited with
// invented numbers. Definition metadata (ids, names, times) mirrors the
// backend registry so routes and filters behave as they will with the API.
import type { Draw, DrawDefinition, DrawState, Provenance, Result, Source, Tier } from "../types";
import { addDays, dayOfWeek, todayIn, zonedToUtcIso } from "../../domain/time";
import { digits, hashString, hex64, mulberry32 } from "./prng";

export const MOCK_TIME_ZONE = "Asia/Kolkata";
const STATE = { code: "NL", name: "Nagaland" };
const SIKKIM = { code: "SK", name: "Sikkim" };
const DAILY = [0, 1, 2, 3, 4, 5, 6];

export const MOCK_DEFINITIONS: DrawDefinition[] = [
  { id: "nl-dear-1pm", state: STATE, lottery: "Dear", name: "Nagaland Dear 1 PM", time_zone: MOCK_TIME_ZONE, status: "active",
    schedule: { local_time: "13:00", days_of_week: DAILY, effective_from: "2026-11-13" } },
  // Sikkim State Dear 6 PM (backend registry id sk-dear-6pm, still paused);
  // the mock runs it daily so the UI can be built ahead of the registry change.
  { id: "sk-dear-6pm", state: SIKKIM, lottery: "Dear", name: "Sikkim Dear 6 PM", time_zone: MOCK_TIME_ZONE, status: "active",
    schedule: { local_time: "18:00", days_of_week: DAILY, effective_from: "2026-11-13" } },
  { id: "nl-dear-8pm", state: STATE, lottery: "Dear", name: "Nagaland Dear 8 PM", time_zone: MOCK_TIME_ZONE, status: "active",
    schedule: { local_time: "20:00", days_of_week: DAILY, effective_from: "2026-11-13" } }
];

const SOURCE_FEED: Source = { id: "mock_feed", name: "Mock aggregator feed (synthetic)", authority: "secondary", medium: "api" };
const SOURCE_BULLETIN: Source = { id: "mock_bulletin", name: "Mock official bulletin (synthetic)", authority: "official", medium: "pdf" };
const SOURCE_MIRROR: Source = { id: "mock_mirror", name: "Mock results mirror (synthetic)", authority: "secondary", medium: "html" };

/** How many past days of draws the mock holds per active definition. */
export const MOCK_HISTORY_DAYS = 75;

export interface MockDraw {
  draw: Draw;
  /** Present only when draw.state is "published", exactly as the API projects it. */
  result: Result | null;
}

type Profile =
  | { state: Exclude<DrawState, "published"> }
  | { state: "published"; kind: "single" | "multi" | "official" | "corrected" | "downgraded" };

/**
 * Deterministic state profile for a draw `age` days before today. Recent and
 * fixed offsets exercise every state the contract defines.
 */
function profileFor(definitionId: string, age: number, scheduledPassed: boolean): Profile {
  const is1pm = definitionId === "nl-dear-1pm";
  if (age === 0) return scheduledPassed ? { state: "published", kind: "single" } : { state: "pending" };
  if (age === 1) return { state: "published", kind: is1pm ? "single" : "downgraded" };
  if (age === 2 && !is1pm) return { state: "under_review" };
  if (age === 3 && is1pm) return { state: "published", kind: "corrected" };
  if (age === 4 && is1pm) return { state: "withheld" };
  if (age === 6 && !is1pm) return { state: "missing" };
  if (age === 9 && is1pm) return { state: "cancelled" };
  if (age === 12 && !is1pm) return { state: "under_review" };
  return { state: "published", kind: age % 5 === 0 ? "official" : "multi" };
}

function tiersFor(drawId: string): Tier[] {
  const rand = mulberry32(hashString(`synthetic:${drawId}`));
  const series = `${digits(rand, 2)}${"XYZ"[Math.floor(rand() * 3)]}`;
  const first5 = digits(rand, 5);
  const unique = (n: number, len: number, taken: Set<string>) => {
    const out: string[] = [];
    while (out.length < n) {
      const v = digits(rand, len);
      if (!taken.has(v)) { taken.add(v); out.push(v); }
    }
    return out.sort();
  };
  const fives = new Set<string>([first5]);
  const fours = new Set<string>();
  return [
    { id: "first", label: "1st prize", ordered: false, entries: [`${series} ${first5}`] },
    { id: "consolation", label: "Consolation", ordered: false, entries: [first5] },
    { id: "second", label: "2nd prize", ordered: false, entries: unique(10, 5, fives) },
    { id: "third", label: "3rd prize", ordered: false, entries: unique(10, 4, fours) },
    { id: "fourth", label: "4th prize", ordered: false, entries: unique(10, 4, fours) },
    { id: "fifth", label: "5th prize", ordered: false, entries: unique(100, 4, fours) }
  ];
}

function plusMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60000).toISOString().replace(/\.\d{3}Z$/, "Z");
}

function provenanceFor(kind: Extract<Profile, { state: "published" }>["kind"], drawId: string, scheduledAt: string): { verification: Result["verification"]; provenance: Provenance } {
  const rand = mulberry32(hashString(`provenance:${drawId}`));
  const base = { payload_hash: hex64(rand) };
  switch (kind) {
    case "single":
      return { verification: "provisional", provenance: { ...base, version: 1, verification_level: "single_source", established_at: plusMinutes(scheduledAt, 24), established_by: "rules", basis_observation_count: 1, sources: [SOURCE_FEED] } };
    case "multi":
      return { verification: "verified", provenance: { ...base, version: 2, verification_level: "multi_source", established_at: plusMinutes(scheduledAt, 52), established_by: "rules", basis_observation_count: 2, sources: [SOURCE_FEED, SOURCE_MIRROR] } };
    case "official":
      return { verification: "verified", provenance: { ...base, version: 2, verification_level: "official_document", established_at: plusMinutes(scheduledAt, 26 * 60), established_by: "operator", basis_observation_count: 2, sources: [SOURCE_FEED, SOURCE_BULLETIN] } };
    case "corrected":
      return { verification: "verified", provenance: { ...base, version: 3, verification_level: "manual_verified", established_at: plusMinutes(scheduledAt, 19 * 60), established_by: "operator", basis_observation_count: 3, sources: [SOURCE_FEED, SOURCE_MIRROR] } };
    case "downgraded":
      // Stored as multi_source, but one corroborating source is no longer approved:
      // the API reports provisional and lists only the approved source.
      return { verification: "provisional", provenance: { ...base, version: 2, verification_level: "multi_source", established_at: plusMinutes(scheduledAt, 48), established_by: "rules", basis_observation_count: 2, sources: [SOURCE_FEED] } };
  }
}

/** Build the synthetic store as seen at `now`. Newest first, ordered (draw_date desc, draw_id desc). */
/** Default time after the scheduled draw at which the mock publishes today's result. */
export const MOCK_PUBLISH_DELAY_MS = 20 * 60000;

export function buildMockDraws(now: Date, publishDelayMs = MOCK_PUBLISH_DELAY_MS): MockDraw[] {
  const today = todayIn(MOCK_TIME_ZONE, now);
  const out: MockDraw[] = [];
  for (const def of MOCK_DEFINITIONS) {
    if (!def.schedule) continue;
    for (let age = 0; age < MOCK_HISTORY_DAYS; age++) {
      const date = addDays(today, -age);
      if (!def.schedule.days_of_week.includes(dayOfWeek(date))) continue;
      const drawId = `${def.id}:${date}`;
      const scheduledAt = zonedToUtcIso(date, def.schedule.local_time, def.time_zone);
      const profile = profileFor(def.id, age, Date.parse(scheduledAt) + publishDelayMs <= now.getTime());
      const draw: Draw = { draw_id: drawId, definition_id: def.id, draw_date: date, scheduled_at: scheduledAt, state: profile.state };
      let result: Result | null = null;
      if (profile.state === "published") {
        const { verification, provenance } = provenanceFor(profile.kind, drawId, scheduledAt);
        result = {
          draw_id: drawId, definition_id: def.id, state: def.state, lottery: def.lottery, draw_name: def.name, time_zone: def.time_zone,
          draw_date: date, scheduled_at: scheduledAt, verification, format: { id: "nl-dear-standard", version: 1 }, tiers: tiersFor(drawId), provenance
        };
      }
      out.push({ draw, result });
    }
  }
  return out.sort((a, b) => (a.draw.draw_date === b.draw.draw_date ? (a.draw.draw_id < b.draw.draw_id ? 1 : -1) : a.draw.draw_date < b.draw.draw_date ? 1 : -1));
}
