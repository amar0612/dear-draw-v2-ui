/**
 * Deterministic synthetic draws and results. Every number here is generated
 * from a seed and is NOT a real result; MockAdapter labels all of it
 * MOCK_FIXTURE. Draws exist only for definitions with a registered schedule
 * (1 PM, 8 PM) and only from the date the backend established it. The paused
 * 6 PM definition has no draws at all.
 *
 * The dataset is anchored at a fixed mock "today" so fixtures and tests never
 * depend on the clock. Special cases cover every contract state.
 */
import { createPrng, seedFrom } from "./prng";
import { DEFINITIONS, ESTABLISHED_FROM, MOCK_SOURCES } from "./registry";
import type { WireDefinition, WireDraw, WireResult, WireSource, WireTier } from "./types";

export const MOCK_TODAY = "2026-12-14";
const SEED = "dear-draw-v2-ui/mock/v1";
const IST_OFFSET_MIN = 330;

type Kind =
  | "provisional"      // single source, rules, v1
  | "corroborated"     // two approved sources, rules, v2, verified
  | "downgraded"       // stored multi_source, one approved source left: provisional
  | "corrected"        // operator correction, manual_verified, v2, verified
  | "official"         // operator, official_document, verified
  | "pending" | "under_review" | "withheld" | "missing" | "cancelled";

/** Fixed special cases so every state the contract allows is present. */
const SPECIAL: Readonly<Record<string, Kind>> = {
  "nl-dear-8pm:2026-12-14": "pending",
  "nl-dear-1pm:2026-12-14": "provisional",
  "nl-dear-8pm:2026-12-13": "under_review",
  "nl-dear-1pm:2026-12-12": "withheld",
  "nl-dear-1pm:2026-12-10": "corrected",
  "nl-dear-8pm:2026-12-08": "downgraded",
  "nl-dear-8pm:2026-12-05": "corroborated",
  "nl-dear-1pm:2026-12-01": "official",
  "nl-dear-1pm:2026-11-27": "cancelled",
  "nl-dear-8pm:2026-11-20": "missing"
};

export interface MockDraw {
  readonly draw: WireDraw;
  readonly result: WireResult | null;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function instant(date: string, localTime: string, plusMin = 0): string {
  const [h, m] = localTime.split(":").map(Number);
  const ms = Date.parse(`${date}T00:00:00Z`) + (((h ?? 0) * 60 + (m ?? 0) - IST_OFFSET_MIN + plusMin) * 60_000);
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
}

function digits(rand: () => number, n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) s += String(Math.floor(rand() * 10));
  return s;
}

function distinct(rand: () => number, n: number, count: number, taken: Set<string>): string[] {
  const out: string[] = [];
  while (out.length < count) {
    const v = digits(rand, n);
    if (!taken.has(v)) {
      taken.add(v);
      out.push(v);
    }
  }
  return out.sort();
}

/** Tiers in the shape of the registry's nl-dear-standard format, v1. */
function tiers(rand: () => number): WireTier[] {
  const series = `${digits(rand, 2)}${"ABCDEFGHJKL".charAt(Math.floor(rand() * 11))}`;
  const number = digits(rand, 5);
  const lastFour = new Set<string>();
  return [
    { id: "first", label: "1st prize", ordered: false, entries: [`${series} ${number}`] },
    { id: "consolation", label: "Consolation", ordered: false, entries: [number] },
    { id: "second", label: "2nd prize", ordered: false, entries: distinct(rand, 5, 10, new Set([number])) },
    { id: "third", label: "3rd prize", ordered: false, entries: distinct(rand, 4, 10, lastFour) },
    { id: "fourth", label: "4th prize", ordered: false, entries: distinct(rand, 4, 10, lastFour) },
    { id: "fifth", label: "5th prize", ordered: false, entries: distinct(rand, 4, 100, lastFour) }
  ];
}

function hash(rand: () => number): string {
  let s = "";
  for (let i = 0; i < 64; i++) s += "0123456789abcdef".charAt(Math.floor(rand() * 16));
  return s;
}

function kindFor(drawId: string, rand: () => number): Kind {
  return SPECIAL[drawId] ?? (rand() < 0.7 ? "corroborated" : "provisional");
}

function buildResult(def: WireDefinition, localTime: string, date: string, drawId: string, kind: Kind, rand: () => number): WireResult {
  const verified = kind === "corroborated" || kind === "corrected" || kind === "official";
  const sources: WireSource[] =
    kind === "corroborated" ? [MOCK_SOURCES.official, MOCK_SOURCES.secondary]
    : kind === "official" ? [MOCK_SOURCES.official]
    : kind === "corrected" ? [MOCK_SOURCES.official, MOCK_SOURCES.operator]
    : [MOCK_SOURCES.secondary];
  const level =
    kind === "corroborated" || kind === "downgraded" ? "multi_source"
    : kind === "corrected" ? "manual_verified"
    : kind === "official" ? "official_document"
    : "single_source";
  const operator = kind === "corrected" || kind === "official";
  const version = kind === "provisional" ? 1 : 2;
  const minutesAfter = kind === "provisional" ? 35 : kind === "corrected" ? 60 * 18 : 50;
  return {
    draw_id: drawId,
    definition_id: def.id,
    state: { ...def.state },
    lottery: def.lottery,
    draw_name: def.name,
    time_zone: def.time_zone,
    draw_date: date,
    scheduled_at: instant(date, localTime),
    verification: verified ? "verified" : "provisional",
    format: { id: "nl-dear-standard", version: 1 },
    tiers: tiers(rand),
    provenance: {
      version,
      payload_hash: hash(rand),
      verification_level: level,
      established_at: instant(date, localTime, minutesAfter),
      established_by: operator ? "operator" : "rules",
      // A source that lost approval still counts as a basis observation but is not listed.
      basis_observation_count: kind === "downgraded" ? 2 : sources.length,
      sources: sources.map((s) => ({ ...s }))
    }
  };
}

let cache: readonly MockDraw[] | null = null;

/** All mock draws, newest first by (draw_date desc, draw_id desc), as the API orders them. */
export function mockDraws(): readonly MockDraw[] {
  if (cache) return cache;
  const out: MockDraw[] = [];
  for (const def of DEFINITIONS) {
    const schedule = def.schedule;
    if (def.status !== "active" || schedule === null) continue; // never invent draws for paused/unscheduled definitions
    for (let date = schedule.effective_from; date <= MOCK_TODAY; date = addDays(date, 1)) {
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
      if (!schedule.days_of_week.includes(weekday)) continue;
      const drawId = `${def.id}:${date}`;
      const rand = createPrng(seedFrom(`${SEED}|${drawId}`));
      const kind = kindFor(drawId, rand);
      const draw: WireDraw = {
        draw_id: drawId,
        definition_id: def.id,
        draw_date: date,
        scheduled_at: instant(date, schedule.local_time),
        state:
          kind === "pending" || kind === "under_review" || kind === "withheld" || kind === "missing" || kind === "cancelled"
            ? kind
            : "published"
      };
      out.push({ draw, result: draw.state === "published" ? buildResult(def, schedule.local_time, date, drawId, kind, rand) : null });
    }
  }
  out.sort((a, b) => (a.draw.draw_date === b.draw.draw_date ? cmp(b.draw.draw_id, a.draw.draw_id) : cmp(b.draw.draw_date, a.draw.draw_date)));
  cache = out;
  return out;
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export { ESTABLISHED_FROM };
