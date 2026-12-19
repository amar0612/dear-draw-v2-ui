import { FlaskConical, UserCog } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Banner } from "../../components/Banner";
import { useServices } from "../../services/react";

/**
 * Mandatory whenever data comes from mock fixtures (docs/API_INTEGRATION.md
 * §4.1): rendered by both shells on every route, not dismissible, a named
 * complementary landmark (announced once, not as a live alert). Never shown
 * in API mode.
 */
export function SyntheticDataBanner() {
  const { t } = useTranslation();
  const { origin } = useServices();
  if (origin !== "mock") return null;
  return (
    <aside aria-label={t("mock.banner.title")} data-testid="synthetic-data-banner">
      <Banner tone="warning" icon={<FlaskConical size={18} aria-hidden="true" />}>
        <strong>{t("mock.banner.title")}</strong> · {t("mock.banner.body")}
      </Banner>
    </aside>
  );
}

/** Labels the development/test mock session wherever it is active. */
export function MockSessionNotice() {
  const { t } = useTranslation();
  const { session } = useServices();
  if (session.session.kind !== "mock") return null;
  return (
    <Banner tone="info" icon={<UserCog size={18} aria-hidden="true" />} data-testid="mock-session-notice">
      {t("shell.mockSession")}
    </Banner>
  );
}
