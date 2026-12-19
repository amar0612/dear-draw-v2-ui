import { useTranslation } from "react-i18next";
import { formatDateTimeInZone } from "../../i18n/format";
import { Badge } from "../Badge";
import { FRESHNESS_META } from "./statusMeta";

export interface FreshnessStampProps {
  /** ISO UTC instant of the last successful server publication. */
  updatedAt: string;
  timeZone: string;
  /** Whether the server-configured stale threshold has passed. The client never decides the threshold. */
  stale: boolean;
}

/** "Updated …" with a stale warning; freshness is shown alongside status, never merged into it (OD10). */
export function FreshnessStamp({ updatedAt, timeZone, stale }: FreshnessStampProps) {
  const { t } = useTranslation();
  const meta = stale ? FRESHNESS_META.stale : FRESHNESS_META.fresh;
  const time = formatDateTimeInZone(updatedAt, timeZone);
  return (
    <Badge
      tone={meta.tone}
      icon={<meta.Icon size={14} aria-hidden="true" />}
      label={stale ? t("freshness.stale", { time }) : t("freshness.updated", { time })}
      data-testid="freshness"
    />
  );
}
