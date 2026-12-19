import { useId } from "react";
import { useTranslation } from "react-i18next";
import styles from "./experience.module.css";

/**
 * Branch context slot for the Retailer shell (docs/ARCHITECTURE.md §7).
 * Disabled in FE0: there are no branches without retailer accounts, and no
 * branch is ever invented.
 */
export function BranchSelector() {
  const { t } = useTranslation();
  const hintId = useId();
  return (
    <label className={styles.branch}>
      <span className="visually-hidden">{t("shell.branch.label")}</span>
      <select disabled aria-describedby={hintId} data-testid="branch-selector" className={styles.select}>
        <option>{t("shell.branch.none")}</option>
      </select>
      <span id={hintId} className="visually-hidden">{t("shell.branch.unavailable")}</span>
    </label>
  );
}
