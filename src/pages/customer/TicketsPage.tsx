import { useTranslation } from "react-i18next";
import { NotAvailableState } from "../../components/states/ScreenState";
import { Page, Section } from "../../layouts/Page";

/**
 * My Tickets. The Results section is filled by the results PR (FE0 step 7);
 * ticket entry and storage are outside FE0.
 */
export function TicketsPage() {
  const { t } = useTranslation();
  return (
    <Page title={t("nav.customer.tickets")}>
      <Section title={t("pages.tickets.results")} testId="tickets-results">
        <NotAvailableState />
      </Section>
      <Section title={t("pages.tickets.tickets")} testId="tickets-own">
        <NotAvailableState />
      </Section>
    </Page>
  );
}
