import { useTranslation } from "react-i18next";
import { CircleHelp } from "lucide-react";
import { Link } from "react-router";
import { ScreenState } from "../components/states/ScreenState";
import { Page } from "../layouts/Page";

export function NotFoundPage({ homeTo = "/" }: { homeTo?: string }) {
  const { t } = useTranslation();
  return (
    <Page title={t("pages.notFound.title")}>
      <ScreenState Icon={CircleHelp} title={t("pages.notFound.body")} action={<Link to={homeTo}>{t("pages.notFound.home")}</Link>} testId="state-not-found" />
    </Page>
  );
}
