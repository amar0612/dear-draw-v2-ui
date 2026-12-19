import { useTranslation } from "react-i18next";
import { usePreferences, type MotionPreference, type TextScale, type ThemePreference } from "../../app/preferences";
import { SegmentedControl } from "../../components/SegmentedControl";
import styles from "./PreferencesPanel.module.css";

/** Theme, text size and motion, stored on this device only. */
export function PreferencesPanel() {
  const { t } = useTranslation();
  const { preferences, setPreference } = usePreferences();
  return (
    <div className={styles.panel}>
      <SegmentedControl<ThemePreference>
        legend={t("preferences.theme.label")}
        value={preferences.theme}
        onChange={(v) => { setPreference("theme", v); }}
        options={[{ value: "system", label: t("preferences.theme.system") }, { value: "light", label: t("preferences.theme.light") }, { value: "dark", label: t("preferences.theme.dark") }]}
      />
      <SegmentedControl<TextScale>
        legend={t("preferences.textSize.label")}
        value={preferences.textScale}
        onChange={(v) => { setPreference("textScale", v); }}
        options={[{ value: "1", label: t("preferences.textSize.normal") }, { value: "1.15", label: t("preferences.textSize.large") }, { value: "1.3", label: t("preferences.textSize.larger") }]}
      />
      <SegmentedControl<MotionPreference>
        legend={t("preferences.motion.label")}
        value={preferences.motion}
        onChange={(v) => { setPreference("motion", v); }}
        options={[{ value: "system", label: t("preferences.motion.system") }, { value: "reduce", label: t("preferences.motion.reduce") }, { value: "full", label: t("preferences.motion.full") }]}
      />
    </div>
  );
}
