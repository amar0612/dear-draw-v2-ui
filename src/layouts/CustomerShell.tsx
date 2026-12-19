import { Bell, ChartNoAxesColumn, Compass, Ticket, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ModeSwitch } from "../features/experience/ModeSwitch";
import { AppShell } from "./AppShell";

/** Customer experience (default): Discover · My Tickets · Insights · Alerts · Profile. */
export function CustomerShell({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <AppShell
      experience="customer"
      title={t("app.name")}
      homeTo="/"
      navLabel={t("shell.customerNav")}
      headerExtras={<ModeSwitch to="retailer" />}
      nav={[
        { to: "/", label: t("nav.customer.discover"), Icon: Compass, end: true },
        { to: "/tickets", label: t("nav.customer.tickets"), Icon: Ticket },
        { to: "/insights", label: t("nav.customer.insights"), Icon: ChartNoAxesColumn },
        { to: "/alerts", label: t("nav.customer.alerts"), Icon: Bell },
        { to: "/profile", label: t("nav.customer.profile"), Icon: UserRound }
      ]}
    >
      {children}
    </AppShell>
  );
}
