import { useTranslation } from "react-i18next";
import { NotAvailableState } from "../../components/states/ScreenState";
import { Page } from "../../layouts/Page";

/** Discovery (search, map, retailers) is outside FE0: no shops, stock or locations are shown or invented. */
export function DiscoverPage() {
  const { t } = useTranslation();
  return (
    <Page title={t("nav.customer.discover")}>
      <NotAvailableState />
    </Page>
  );
}
