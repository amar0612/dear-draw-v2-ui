import {
  Ban,
  CircleHelp,
  Clock,
  ClockAlert,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  FileQuestion,
  FlaskConical,
  GitCompare,
  Hourglass,
  Newspaper,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
  Sigma,
  TriangleAlert,
  type LucideIcon
} from "lucide-react";
import type { ProvenanceStatus } from "../../domain/provenance";
import type { DrawState } from "../../domain/drawState";
import type { Tone } from "../Badge";

export interface StatusMeta {
  tone: Tone;
  Icon: LucideIcon;
}

/** docs/DESIGN_SYSTEM.md §4. Each status has its own icon; labels come from the i18n catalogue. */
export const PROVENANCE_META: Record<ProvenanceStatus, StatusMeta> = {
  OFFICIAL_VERIFIED: { tone: "verified", Icon: ShieldCheck },
  PROVISIONAL: { tone: "warning", Icon: TriangleAlert },
  MOCK_FIXTURE: { tone: "warning", Icon: FlaskConical },
  SIMULATION_UNVALIDATED: { tone: "warning", Icon: Sigma },
  QUARANTINED: { tone: "quarantined", Icon: SearchCheck },
  UNKNOWN: { tone: "unknown", Icon: CircleHelp }
};

/**
 * Draw states. under_review and withheld are the QUARANTINED presentation
 * (docs/ARCHITECTURE.md §4.1). "published" is neutral on purpose: being
 * published says nothing about verification, which has its own badge.
 */
export const DRAW_STATE_META: Record<DrawState, StatusMeta> = {
  published: { tone: "neutral", Icon: Newspaper },
  pending: { tone: "live", Icon: Hourglass },
  under_review: PROVENANCE_META.QUARANTINED,
  withheld: PROVENANCE_META.QUARANTINED,
  missing: { tone: "error", Icon: FileQuestion },
  cancelled: { tone: "muted", Icon: Ban }
};

export type SyncState = "pending" | "syncing" | "synced" | "failed" | "conflict";

export const SYNC_META: Record<SyncState, StatusMeta> = {
  pending: { tone: "warning", Icon: CloudUpload },
  syncing: { tone: "live", Icon: RefreshCw },
  synced: { tone: "verified", Icon: CloudCheck },
  failed: { tone: "error", Icon: CloudAlert },
  conflict: { tone: "quarantined", Icon: GitCompare }
};

export const FRESHNESS_META = {
  fresh: { tone: "neutral", Icon: Clock },
  stale: { tone: "warning", Icon: ClockAlert }
} as const satisfies Record<string, StatusMeta>;
