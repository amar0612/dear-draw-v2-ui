import { useTranslation } from "react-i18next";
import type { DrawState } from "../../domain/drawState";
import { Badge } from "../Badge";
import { DRAW_STATE_META } from "./statusMeta";

export function DrawStateBadge({ state }: { state: DrawState }) {
  const { t } = useTranslation();
  const { tone, Icon } = DRAW_STATE_META[state];
  return (
    <Badge
      tone={tone}
      icon={<Icon size={14} aria-hidden="true" />}
      label={t(`drawState.${state}.label`)}
      detail={t(`drawState.${state}.detail`)}
      data-testid="draw-state-badge"
    />
  );
}
