/**
 * What the UI knows about draws and results after the adapter has validated
 * and mapped a payload (docs/ARCHITECTURE.md §4.1). Field names are the
 * UI's own; the wire shapes stay in contracts/.
 */
import type { DrawState } from "./drawState";
import type { ProvenanceStatus } from "./provenance";

/** Where data came from. "mock" data is synthetic and always MOCK_FIXTURE. */
export type DataOrigin = "mock" | "api";

export interface SourceView {
  readonly id: string;
  readonly name: string;
  readonly authority: "official" | "secondary" | "internal";
  readonly medium: "api" | "html" | "pdf" | "manual" | "legacy_archive";
}

export interface ProvenanceView {
  readonly version: number;
  readonly payloadHash: string;
  readonly verificationLevel: "single_source" | "multi_source" | "manual_verified" | "official_document";
  readonly establishedAt: string;
  readonly establishedBy: "rules" | "operator";
  readonly basisObservationCount: number;
  readonly sources: readonly SourceView[];
}

export interface TierView {
  readonly id: string;
  readonly label: string;
  readonly ordered: boolean;
  readonly entries: readonly string[];
}

export interface ResultView {
  readonly origin: DataOrigin;
  readonly drawId: string;
  readonly definitionId: string;
  readonly stateCode: string;
  readonly stateName: string;
  readonly lottery: string;
  readonly drawName: string;
  readonly timeZone: string;
  readonly drawDate: string;
  readonly scheduledAt: string | null;
  /** OFFICIAL_VERIFIED, PROVISIONAL, MOCK_FIXTURE or UNKNOWN. */
  readonly status: ProvenanceStatus;
  /** For MOCK_FIXTURE only: the backend status the fixture imitates. Otherwise null. */
  readonly simulates: ProvenanceStatus | null;
  readonly format: { readonly id: string; readonly version: number };
  /** The numbers as given, or null when they must not be shown (status UNKNOWN). */
  readonly tiers: readonly TierView[] | null;
  readonly provenance: ProvenanceView;
}

export interface DrawView {
  readonly origin: DataOrigin;
  readonly drawId: string;
  readonly definitionId: string;
  readonly drawDate: string;
  readonly scheduledAt: string | null;
  readonly state: DrawState;
  /** Result status when published, QUARANTINED when being checked, UNKNOWN if inconsistent, null otherwise. */
  readonly status: ProvenanceStatus | null;
  /** Present only when the draw is published and the payload is consistent. */
  readonly result: ResultView | null;
}

export interface ScheduleView {
  readonly localTime: string;
  readonly daysOfWeek: readonly number[];
  readonly effectiveFrom: string;
}

export interface DrawDefinitionView {
  readonly origin: DataOrigin;
  readonly id: string;
  readonly stateCode: string;
  readonly stateName: string;
  readonly lottery: string;
  readonly name: string;
  readonly timeZone: string;
  readonly status: "active" | "paused";
  /** As the API gives it; null means no schedule is established. Never filled in by the UI. */
  readonly schedule: ScheduleView | null;
}

export interface HealthView {
  readonly origin: DataOrigin;
  readonly status: "ok" | "unavailable";
  readonly database: "ok" | "unavailable";
  readonly apiVersion: string;
}

export interface ResultPageView {
  readonly items: readonly ResultView[];
  readonly limit: number;
  /** Opaque; pass back unchanged. null on the last page. */
  readonly nextCursor: string | null;
}

/** A definition has an upcoming draw time only if it is active AND has an established schedule. */
export function isScheduled(def: DrawDefinitionView): def is DrawDefinitionView & { schedule: ScheduleView } {
  return def.status === "active" && def.schedule !== null;
}
