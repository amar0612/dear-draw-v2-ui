import { useTranslation } from "react-i18next";
import { Badge } from "../../components/Badge";
import { DRAW_STATE_META, PROVENANCE_META } from "../../components/status/statusMeta";
import styles from "./HowResultsWork.module.css";

const STATUSES = ["OFFICIAL_VERIFIED", "PROVISIONAL", "QUARANTINED", "UNKNOWN", "MOCK_FIXTURE"] as const;
const DRAW_STATES = ["pending", "missing", "cancelled"] as const;

// The badge as users see it, without the hidden detail: the definition follows in <dd>.
function Label({ meta, label }: { meta: { tone: Parameters<typeof Badge>[0]["tone"]; Icon: (typeof PROVENANCE_META)["UNKNOWN"]["Icon"] }; label: string }) {
  return <Badge tone={meta.tone} icon={<meta.Icon size={14} aria-hidden="true" />} label={label} />;
}

/**
 * Explains the labels users will see, using only the catalogue's approved
 * definitions (docs/ARCHITECTURE.md §4). No claim here goes beyond them.
 */
export function HowResultsWork({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const { t } = useTranslation();
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className={styles.root} data-testid="how-results-work">
      <p>{t("howResults.intro")}</p>
      <H className={styles.heading}>{t("howResults.statuses")}</H>
      <dl className={styles.list}>
        {STATUSES.map((s) => (
          <div key={s} className={styles.item}>
            <dt><Label meta={PROVENANCE_META[s]} label={t(`provenance.${s}.label`)} /></dt>
            <dd>{t(`provenance.${s}.detail`)}</dd>
          </div>
        ))}
      </dl>
      <H className={styles.heading}>{t("howResults.drawStates")}</H>
      <dl className={styles.list}>
        {DRAW_STATES.map((s) => (
          <div key={s} className={styles.item}>
            <dt><Label meta={DRAW_STATE_META[s]} label={t(`drawState.${s}.label`)} /></dt>
            <dd>{t(`drawState.${s}.detail`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
