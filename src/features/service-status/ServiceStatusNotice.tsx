import { CloudOff, ServerCrash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Banner } from "../../components/Banner";
import { useServiceStatus } from "./useServiceStatus";

/** Shown only when the results service is not usable. Nothing is shown while checking or when it is fine. */
export function ServiceStatusNotice() {
  const { t } = useTranslation();
  const { data } = useServiceStatus();
  if (!data || data.state === "ok") return null;
  const unreachable = data.state === "unreachable";
  const Icon = unreachable ? CloudOff : ServerCrash;
  return (
    <Banner tone={unreachable ? "warning" : "error"} role="status" icon={<Icon size={18} aria-hidden="true" />} data-testid={`service-${data.state}`}>
      {t(`service.${data.state}`)}
    </Banner>
  );
}
