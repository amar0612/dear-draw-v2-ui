import { useTranslation } from "react-i18next";
import { ModeSwitch } from "../../features/experience/ModeSwitch";
import { PreferencesPanel } from "../../features/preferences/PreferencesPanel";
import { Page, Section } from "../../layouts/Page";

export function RetailerProfilePage() {
  const { t } = useTranslation();
  return (
    <Page title={t("nav.retailer.profile")}>
      <Section title={t("profile.display")}>
        <PreferencesPanel />
      </Section>
      <Section title={t("profile.experience")}>
        <ModeSwitch to="customer" variant="block" />
      </Section>
    </Page>
  );
}
