import { useApiRuntime } from "../../api/context";
import { IconFlask } from "../icons";

/** Always visible in mock mode, on every page. */
export function MockBanner() {
  const { mode, scenario } = useApiRuntime();
  if (mode !== "mock") return null;
  return (
    <div className="mock-banner" role="note" data-testid="mock-banner">
      <IconFlask className="mock-banner__icon" />
      <p>
        <strong>Synthetic demo data.</strong> Every number on this site is generated for development and is not a real lottery result. Source names are fictional.
      </p>
      {scenario && scenario !== "default" ? <span className="mock-banner__scenario">scenario: {scenario}</span> : null}
    </div>
  );
}
