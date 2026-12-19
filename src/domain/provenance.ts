/**
 * The six canonical provenance statuses and their rules
 * (docs/ARCHITECTURE.md §4). No status may be added without an approved
 * documentation change.
 */
export const PROVENANCE_STATUSES = [
  "OFFICIAL_VERIFIED",
  "PROVISIONAL",
  "MOCK_FIXTURE",
  "SIMULATION_UNVALIDATED",
  "QUARANTINED",
  "UNKNOWN"
] as const;

export type ProvenanceStatus = (typeof PROVENANCE_STATUSES)[number];

/** Weakest first: combining inputs takes the first status present in this order. */
export const PRECEDENCE: readonly ProvenanceStatus[] = [
  "UNKNOWN",
  "QUARANTINED",
  "MOCK_FIXTURE",
  "SIMULATION_UNVALIDATED",
  "PROVISIONAL",
  "OFFICIAL_VERIFIED"
];

export function isProvenanceStatus(value: unknown): value is ProvenanceStatus {
  return typeof value === "string" && (PROVENANCE_STATUSES as readonly string[]).includes(value);
}

/** Anything unrecognised is UNKNOWN, never verified (fail closed). */
export function toProvenanceStatus(value: unknown): ProvenanceStatus {
  return isProvenanceStatus(value) ? value : "UNKNOWN";
}

/** The weakest of the given statuses. An empty input is UNKNOWN. */
export function weakest(statuses: readonly ProvenanceStatus[]): ProvenanceStatus {
  for (const s of PRECEDENCE) if (statuses.includes(s)) return s;
  return "UNKNOWN";
}

/**
 * Status of content the frontend computes from inputs: the weakest input,
 * capped at PROVISIONAL. Frontend-derived content is never OFFICIAL_VERIFIED.
 */
export function derivedStatus(inputs: readonly ProvenanceStatus[]): ProvenanceStatus {
  const w = weakest(inputs);
  return w === "OFFICIAL_VERIFIED" ? "PROVISIONAL" : w;
}

/** Frontend logic may lower a status but never raise it. */
export function lowerTo(current: ProvenanceStatus, proposed: ProvenanceStatus): ProvenanceStatus {
  return weakest([current, proposed]);
}
