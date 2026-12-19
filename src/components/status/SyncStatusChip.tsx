import { useTranslation } from "react-i18next";
import { Badge } from "../Badge";
import { SYNC_META, type SyncState } from "./statusMeta";

/**
 * Sync state of an offline-capable record (Pending Sync / Syncing / Synced /
 * Failed / Conflict; docs/ARCHITECTURE.md §7). Built in FE0 for later retailer
 * and ticket features; not shown with invented data.
 */
export function SyncStatusChip({ state }: { state: SyncState }) {
  const { t } = useTranslation();
  const { tone, Icon } = SYNC_META[state];
  return <Badge tone={tone} icon={<Icon size={14} aria-hidden="true" />} label={t(`sync.${state}`)} data-testid="sync-status" />;
}
