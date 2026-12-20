import { useApiRuntime } from "../../api/context";
import { IconFlask } from "../icons";
import { useT } from "../../i18n";

/** Always visible in mock mode, on every page. */
export function MockBanner() {
  const { mode, scenario } = useApiRuntime();
  const t = useT();
  if (mode !== "mock") return null;
  return (
    <div className="mock-banner" role="note" data-testid="mock-banner">
      <IconFlask className="mock-banner__icon" />
      <p>
        <strong>{t("banner.title")}</strong> {t("banner.body")}
      </p>
      {scenario && scenario !== "default" ? <span className="mock-banner__scenario">scenario: {scenario}</span> : null}
    </div>
  );
}
