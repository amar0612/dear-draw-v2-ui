/**
 * The single place where backend provenance becomes a UI status
 * (docs/ARCHITECTURE.md §4.1). Fail closed: anything unrecognised or
 * inconsistent is UNKNOWN, never verified, and its numbers are not shown.
 */
import type { v1 } from "../../contracts/schemas";
import { mayShowNumbers } from "../domain/drawState";
import type { ProvenanceStatus } from "../domain/provenance";
import type { DataOrigin, DrawDefinitionView, DrawView, HealthView, ResultPageView, ResultView } from "../domain/results";

const VERIFIED_LEVELS: readonly string[] = ["multi_source", "manual_verified", "official_document"];
// provisional: single_source, or a stored multi_source result whose approved corroborating sources no longer number two.
const PROVISIONAL_LEVELS: readonly string[] = ["single_source", "multi_source"];

/**
 * Backend status of a published result, from `verification` and the stored
 * level, cross-checked as the backend itself does (PUBLIC_API.md §1). Any
 * other value, including a "MOCK_FIXTURE" string arriving over HTTP, is UNKNOWN.
 */
export function backendStatus(verification: unknown, level: unknown): ProvenanceStatus {
  if (typeof level !== "string") return "UNKNOWN";
  if (verification === "verified" && VERIFIED_LEVELS.includes(level)) return "OFFICIAL_VERIFIED";
  if (verification === "provisional" && PROVISIONAL_LEVELS.includes(level)) return "PROVISIONAL";
  return "UNKNOWN";
}

/** Whether numbers may be displayed for a result with this status. */
export function numbersAllowed(status: ProvenanceStatus, simulates: ProvenanceStatus | null): boolean {
  if (status === "OFFICIAL_VERIFIED" || status === "PROVISIONAL") return true;
  return status === "MOCK_FIXTURE" && (simulates === "OFFICIAL_VERIFIED" || simulates === "PROVISIONAL");
}

export function mapResult(r: v1.Result, origin: DataOrigin): ResultView {
  const backend = backendStatus(r.verification, r.provenance.verification_level);
  // Mock data is always MOCK_FIXTURE; the API is never allowed to produce it.
  const status: ProvenanceStatus = origin === "mock" ? "MOCK_FIXTURE" : backend;
  const simulates = origin === "mock" ? backend : null;
  const p = r.provenance;
  return {
    origin,
    drawId: r.draw_id,
    definitionId: r.definition_id,
    stateCode: r.state.code,
    stateName: r.state.name,
    lottery: r.lottery,
    drawName: r.draw_name,
    timeZone: r.time_zone,
    drawDate: r.draw_date,
    scheduledAt: r.scheduled_at,
    status,
    simulates,
    format: { id: r.format.id, version: r.format.version },
    tiers: numbersAllowed(status, simulates)
      ? r.tiers.map((t) => ({ id: t.id, label: t.label, ordered: t.ordered, entries: [...t.entries] }))
      : null,
    provenance: {
      version: p.version,
      payloadHash: p.payload_hash,
      verificationLevel: p.verification_level,
      establishedAt: p.established_at,
      establishedBy: p.established_by,
      basisObservationCount: p.basis_observation_count,
      sources: p.sources.map((s) => ({ id: s.id, name: s.name, authority: s.authority, medium: s.medium }))
    }
  };
}

/**
 * Draw detail. Numbers only for a published draw whose result belongs to it;
 * under_review and withheld are QUARANTINED with no result even if one was
 * sent; pending, missing and cancelled carry no status and no result.
 */
export function mapDraw(d: v1.DrawDetail, origin: DataOrigin): DrawView {
  const { draw } = d;
  const base = {
    origin,
    drawId: draw.draw_id,
    definitionId: draw.definition_id,
    drawDate: draw.draw_date,
    scheduledAt: draw.scheduled_at,
    state: draw.state
  };
  if (draw.state === "under_review" || draw.state === "withheld") return { ...base, status: "QUARANTINED", result: null };
  if (!mayShowNumbers(draw.state)) return { ...base, status: null, result: null };
  const r = d.result;
  if (r === null || r.draw_id !== draw.draw_id || r.definition_id !== draw.definition_id || r.draw_date !== draw.draw_date) {
    return { ...base, status: "UNKNOWN", result: null };
  }
  const result = mapResult(r, origin);
  return { ...base, status: result.status, result };
}

export function mapDefinitions(list: v1.DrawDefinitionList, origin: DataOrigin): DrawDefinitionView[] {
  return list.data.map((d) => ({
    origin,
    id: d.id,
    stateCode: d.state.code,
    stateName: d.state.name,
    lottery: d.lottery,
    name: d.name,
    timeZone: d.time_zone,
    status: d.status,
    schedule: d.schedule === null
      ? null
      : { localTime: d.schedule.local_time, daysOfWeek: [...d.schedule.days_of_week], effectiveFrom: d.schedule.effective_from }
  }));
}

export function mapHealth(h: v1.Health, origin: DataOrigin): HealthView {
  return { origin, status: h.status, database: h.database, apiVersion: h.api_version };
}

export function mapPage(p: v1.ResultPage, origin: DataOrigin): ResultPageView {
  return { items: p.data.map((r) => mapResult(r, origin)), limit: p.page.limit, nextCursor: p.page.next_cursor };
}
