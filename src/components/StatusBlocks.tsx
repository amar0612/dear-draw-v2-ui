import type { CSSProperties, ReactNode } from "react";
import { isApiError } from "../api/errors";
import { useT } from "../i18n";
import { IconAlert, IconCloudOff, IconLayers, IconRefresh } from "./icons";

export function Skeleton({ width = "100%", height = 16, style }: { width?: number | string; height?: number | string; style?: CSSProperties }) {
  return <span className="skeleton" style={{ width, height, ...style }} aria-hidden="true" />;
}

export function LoadingBlock({ label = "Loading", lines = 3 }: { label?: string; lines?: number }) {
  return (
    <div className="card card--flat" role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">{label}…</span>
      <div style={{ display: "grid", gap: 12 }}>
        <Skeleton width="40%" height={14} />
        <Skeleton width="70%" height={36} />
        {Array.from({ length: Math.max(0, lines - 2) }, (_, i) => (
          <Skeleton key={i} width={`${85 - i * 12}%`} height={14} />
        ))}
      </div>
    </div>
  );
}

export function EmptyBlock({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="status-block" role="status">
      <IconLayers className="status-block__icon" />
      <p className="status-block__title">{title}</p>
      {children ? <p className="status-block__text">{children}</p> : null}
      {action}
    </div>
  );
}

/** Neutral copy only: API error messages are for logs, not for people. */
export function ErrorBlock({ error, onRetry, notFoundTitle, notFoundText }: { error: unknown; onRetry?: () => void; notFoundTitle?: string; notFoundText?: string }) {
  const t = useT();
  const kind = isApiError(error) ? error.kind : "internal";
  let variant: "error" | "unavailable" = "error";
  let title = t("r.err");
  let text = t("r.errText");
  if (kind === "unavailable") {
    variant = "unavailable";
    title = t("r.errDown");
    text = t("r.errDownText");
  } else if (kind === "not_configured") {
    variant = "unavailable";
    title = t("r.errSetup");
    text = t("r.errSetupText");
  } else if (kind === "not_found") {
    title = notFoundTitle ?? t("r.errNone");
    text = notFoundText ?? t("r.errNoneText");
  } else if (kind === "invalid_parameter") {
    title = t("r.errBad");
    text = t("r.errBadText");
  }
  const Icon = variant === "unavailable" ? IconCloudOff : IconAlert;
  return (
    <div className={`status-block status-block--${variant}`} role="alert" data-error-kind={kind}>
      <Icon className="status-block__icon" />
      <p className="status-block__title">{title}</p>
      <p className="status-block__text">{text}</p>
      {onRetry && kind !== "not_found" && kind !== "invalid_parameter" && kind !== "not_configured" ? (
        <button type="button" className="btn" onClick={onRetry}>
          <IconRefresh /> {t("r.retry")}
        </button>
      ) : null}
    </div>
  );
}
