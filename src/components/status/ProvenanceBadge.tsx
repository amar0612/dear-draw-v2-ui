import { useTranslation } from "react-i18next";
import type { ProvenanceStatus } from "../../domain/provenance";
import { Badge } from "../Badge";
import { PROVENANCE_META } from "./statusMeta";
import styles from "./ProvenanceBadge.module.css";

export interface ProvenanceBadgeProps {
  status: ProvenanceStatus;
  /**
   * Only for MOCK_FIXTURE: the provenance the synthetic record imitates, shown
   * as a secondary note so reviewers can see the state flows (FE0 approval 4).
   */
  simulates?: Exclude<ProvenanceStatus, "MOCK_FIXTURE"> | undefined;
}

export function ProvenanceBadge({ status, simulates }: ProvenanceBadgeProps) {
  const { t } = useTranslation();
  const { tone, Icon } = PROVENANCE_META[status];
  return (
    <span className={styles.wrap}>
      <Badge
        tone={tone}
        icon={<Icon size={14} aria-hidden="true" />}
        label={t(`provenance.${status}.label`)}
        detail={t(`provenance.${status}.detail`)}
        data-testid="provenance-badge"
      />
      {status === "MOCK_FIXTURE" && simulates ? (
        <span className={styles.simulates} data-testid="provenance-simulates">
          {t("simulates", { label: t(`provenance.${simulates}.label`) })}
        </span>
      ) : null}
    </span>
  );
}
