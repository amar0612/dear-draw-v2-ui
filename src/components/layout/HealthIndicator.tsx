import { useApiRuntime } from "../../api/context";
import { useT } from "../../i18n";
import { useHealth } from "../../api/queries";

export function HealthIndicator() {
  const { mode } = useApiRuntime();
  const t = useT();
  const q = useHealth();
  let cls = "health";
  let label = t("r.svcCheck");
  if (q.data?.status === "ok") {
    cls += mode === "mock" ? " health--mock" : " health--ok";
    label = mode === "mock" ? "Mock API online" : t("r.svcOk");
  } else if (q.data?.status === "unavailable" || q.isError) {
    cls += " health--down";
    label = t("r.errDown");
  }
  return (
    <span className={cls} role="status" aria-live="polite" data-testid="health">
      <span className="health__dot" aria-hidden="true" />
      <span className="health__label">{label}</span>
    </span>
  );
}
