import { useApiRuntime } from "../../api/context";
import { useHealth } from "../../api/queries";

export function HealthIndicator() {
  const { mode } = useApiRuntime();
  const q = useHealth();
  let cls = "health";
  let label = "Checking service…";
  if (q.data?.status === "ok") {
    cls += mode === "mock" ? " health--mock" : " health--ok";
    label = mode === "mock" ? "Mock API online" : "Results service online";
  } else if (q.data?.status === "unavailable" || q.isError) {
    cls += " health--down";
    label = "Results service unavailable";
  }
  return (
    <span className={cls} role="status" aria-live="polite" data-testid="health">
      <span className="health__dot" aria-hidden="true" />
      <span className="health__label">{label}</span>
    </span>
  );
}
