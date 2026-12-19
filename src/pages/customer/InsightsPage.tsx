import { useTranslation } from "react-i18next";
import { NotAvailableState } from "../../components/states/ScreenState";
import { Page } from "../../layouts/Page";

export function InsightsPage() {
  const { t } = useTranslation();
  return (
    <Page title={t("nav.customer.insights")}>
      <NotAvailableState />
    </Page>
  );
}
