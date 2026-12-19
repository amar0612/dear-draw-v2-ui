import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { LoadingState, NotAvailableState } from "../components/states/ScreenState";
import { useCan } from "../features/experience/useCan";
import { CustomerShell } from "./CustomerShell";
import { Page } from "./Page";

const RetailerApp = lazy(() => import("./RetailerApp"));

/**
 * /retailer/*. Without the retailer capability (every production build in
 * FE0: there is no sign-in) the Retailer code is never loaded and the
 * customer frame explains that the experience is not available.
 */
export function RetailerGate() {
  const { t } = useTranslation();
  if (!useCan("retailer")) {
    return (
      <CustomerShell>
        <Page title={t("pages.retailerNotAvailable.title")}>
          <NotAvailableState title={t("pages.retailerNotAvailable.title")} body={t("pages.retailerNotAvailable.body")} />
        </Page>
      </CustomerShell>
    );
  }
  return (
    <Suspense fallback={<LoadingState />}>
      <RetailerApp />
    </Suspense>
  );
}
