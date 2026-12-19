import { useTranslation } from "react-i18next";
import { DataSourceInfo } from "../../features/experience/DataSourceInfo";
import { ModeSwitch } from "../../features/experience/ModeSwitch";
import { HowResultsWork } from "../../features/how-results-work/HowResultsWork";
import { PreferencesPanel } from "../../features/preferences/PreferencesPanel";
import { Page, Section } from "../../layouts/Page";
import { useCan } from "../../features/experience/useCan";

export function ProfilePage() {
  const { t } = useTranslation();
  const retailer = useCan("retailer");
  return (
    <Page title={t("nav.customer.profile")}>
      <Section title={t("profile.display")} testId="profile-display">
        <PreferencesPanel />
      </Section>
      {retailer ? (
        <Section title={t("profile.experience")} testId="profile-experience">
          <ModeSwitch to="retailer" variant="block" />
        </Section>
      ) : null}
      <Section title={t("profile.howResults")} testId="profile-how-results">
        <HowResultsWork />
      </Section>
      <Section title={t("profile.dataSource")}>
        <DataSourceInfo />
      </Section>
    </Page>
  );
}
