import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Archive, CircleAlert, CircleX, Construction, Eye, Inbox, Lock, WifiOff, type LucideIcon } from "lucide-react";
import { Banner } from "../Banner";
import { Button } from "../Button";
import { Skeleton } from "../Skeleton";
import { FRESHNESS_META } from "../status/statusMeta";
import styles from "./ScreenState.module.css";

/**
 * Screen-state components for the application screen-state contract
 * (backend docs/product/APPLICATION_ARCHITECTURE.md): loading, empty,
 * offline/cached, stale, permission denied, validation failure, server
 * failure with retry, read-only, deleted/expired, and "not available yet".
 * Pending-sync, failed-sync and conflict use SyncStatusChip on the record.
 */
export interface ScreenStateProps {
  Icon: LucideIcon;
  title: string;
  body?: string | undefined;
  tone?: "neutral" | "error" | "warning";
  action?: ReactNode;
  role?: "status" | "alert";
  testId: string;
}

export function ScreenState({ Icon, title, body, tone = "neutral", action, role = "status", testId }: ScreenStateProps) {
  return (
    <div className={styles.state} role={role} data-testid={testId}>
      <Icon size={40} strokeWidth={1.5} className={`${styles.icon} ${tone === "neutral" ? "" : styles[tone]}`} aria-hidden="true" />
      <p className={styles.title}>{title}</p>
      {body ? <p className={styles.body}>{body}</p> : null}
      {action}
    </div>
  );
}

export function LoadingState({ label, rows = 3 }: { label?: string; rows?: number }) {
  const { t } = useTranslation();
  return (
    <div className={styles.loading} role="status" aria-busy="true" data-testid="state-loading">
      <span className="visually-hidden">{label ?? t("states.loading")}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height="3.5rem" />
      ))}
    </div>
  );
}

export function EmptyState({ title, body }: { title?: string; body?: string }) {
  const { t } = useTranslation();
  return <ScreenState Icon={Inbox} title={title ?? t("states.empty.title")} body={body ?? t("states.empty.body")} testId="state-empty" />;
}

export function ErrorState({ onRetry, body }: { onRetry?: () => void; body?: string }) {
  const { t } = useTranslation();
  return (
    <ScreenState
      Icon={CircleX}
      tone="error"
      role="alert"
      title={t("states.error.title")}
      body={body ?? t("states.error.body")}
      action={onRetry ? <Button variant="primary" onClick={onRetry}>{t("states.error.retry")}</Button> : undefined}
      testId="state-error"
    />
  );
}

export function OfflineState() {
  const { t } = useTranslation();
  return <ScreenState Icon={WifiOff} tone="warning" title={t("states.offline.title")} body={t("states.offline.body")} testId="state-offline" />;
}

export function NotAvailableState({ title, body }: { title?: string; body?: string }) {
  const { t } = useTranslation();
  return <ScreenState Icon={Construction} title={title ?? t("states.notAvailable.title")} body={body ?? t("states.notAvailable.body")} testId="state-not-available" />;
}

export function PermissionDeniedState() {
  const { t } = useTranslation();
  return <ScreenState Icon={Lock} title={t("states.permissionDenied.title")} body={t("states.permissionDenied.body")} testId="state-permission-denied" />;
}

export function ValidationErrorState({ body }: { body?: string }) {
  const { t } = useTranslation();
  return <ScreenState Icon={CircleAlert} tone="error" role="alert" title={t("states.validation.title")} body={body ?? t("states.validation.body")} testId="state-validation" />;
}

export function ExpiredState() {
  const { t } = useTranslation();
  return <ScreenState Icon={Archive} title={t("states.expired.title")} body={t("states.expired.body")} testId="state-expired" />;
}

/** Inline notices that sit above content rather than replacing it. */
export function StaleNotice() {
  const { t } = useTranslation();
  const { Icon } = FRESHNESS_META.stale;
  return (
    <Banner tone="warning" icon={<Icon size={18} aria-hidden="true" />} role="status" data-testid="notice-stale">
      {t("states.stale")}
    </Banner>
  );
}

export function ReadOnlyNotice() {
  const { t } = useTranslation();
  return (
    <Banner tone="neutral" icon={<Eye size={18} aria-hidden="true" />} data-testid="notice-read-only">
      {t("states.readOnly")}
    </Banner>
  );
}
