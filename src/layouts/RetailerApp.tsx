/**
 * The whole Retailer experience in one lazily loaded chunk: shell, routes and
 * pages. It is imported only after the session's retailer capability is
 * confirmed, so customer-only users never download it.
 */
import { Boxes, House, Store, UserRound, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Route, Routes } from "react-router";
import { BranchSelector } from "../features/experience/BranchSelector";
import { ModeSwitch } from "../features/experience/ModeSwitch";
import { NotFoundPage } from "../pages/NotFoundPage";
import { AccountsPage } from "../pages/retailer/AccountsPage";
import { HomePage } from "../pages/retailer/HomePage";
import { RetailerProfilePage } from "../pages/retailer/RetailerProfilePage";
import { ShopsPage } from "../pages/retailer/ShopsPage";
import { StockPage } from "../pages/retailer/StockPage";
import { AppShell } from "./AppShell";

export default function RetailerApp() {
  const { t } = useTranslation();
  return (
    <AppShell
      experience="retailer"
      title={t("app.retailerName")}
      homeTo="/retailer"
      navLabel={t("shell.retailerNav")}
      headerExtras={<><BranchSelector /><ModeSwitch to="customer" /></>}
      nav={[
        { to: "/retailer", label: t("nav.retailer.home"), Icon: House, end: true },
        { to: "/retailer/shops", label: t("nav.retailer.shops"), Icon: Store },
        { to: "/retailer/stock", label: t("nav.retailer.stock"), Icon: Boxes },
        { to: "/retailer/accounts", label: t("nav.retailer.accounts"), Icon: Wallet },
        { to: "/retailer/profile", label: t("nav.retailer.profile"), Icon: UserRound }
      ]}
    >
      <Routes>
        <Route index element={<HomePage />} />
        <Route path="shops" element={<ShopsPage />} />
        <Route path="stock" element={<StockPage />} />
        <Route path="accounts" element={<AccountsPage />} />
        <Route path="profile" element={<RetailerProfilePage />} />
        <Route path="*" element={<NotFoundPage homeTo="/retailer" />} />
      </Routes>
    </AppShell>
  );
}
