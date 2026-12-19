import { ArrowLeftRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useServices } from "../../services/react";
import styles from "./experience.module.css";

/**
 * Switches between the Customer and Retailer experiences. Rendered only when
 * the session reports the retailer capability (docs/ARCHITECTURE.md §5);
 * the client never decides that itself.
 */
export function ModeSwitch({ to, variant = "header" }: { to: "customer" | "retailer"; variant?: "header" | "block" }) {
  const { t } = useTranslation();
  const { session } = useServices();
  if (!session.can("retailer")) return null;
  const toRetailer = to === "retailer";
  return (
    <Link
      to={toRetailer ? "/retailer" : "/"}
      className={variant === "header" ? styles.switchHeader : styles.switchBlock}
      aria-label={t(toRetailer ? "shell.switchToRetailerLabel" : "shell.switchToCustomerLabel")}
      data-testid="mode-switch"
    >
      <ArrowLeftRight size={18} aria-hidden="true" />
      <span>{t(toRetailer ? "shell.switchToRetailer" : "shell.switchToCustomer")}</span>
    </Link>
  );
}
