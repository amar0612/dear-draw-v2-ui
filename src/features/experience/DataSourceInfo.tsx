import { useTranslation } from "react-i18next";
import { useServices } from "../../services/react";

/** Where results come from in this build. */
export function DataSourceInfo() {
  const { t } = useTranslation();
  const { origin } = useServices();
  const key = origin === "mock" ? "profile.dataMock" : origin === "api" ? "profile.dataApi" : "profile.dataNone";
  return <p data-testid="data-source" data-origin={origin}>{t(key)}</p>;
}
