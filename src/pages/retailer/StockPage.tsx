import { useTranslation } from "react-i18next";
import { NotAvailableState } from "../../components/states/ScreenState";
import { Page } from "../../layouts/Page";

/** Retailer operations are outside FE0: no shops, stock, sales or accounts are shown or invented. */
export function StockPage() {
  const { t } = useTranslation();
  return (
    <Page title={t("nav.retailer.stock")}>
      <NotAvailableState />
    </Page>
  );
}
