import { useRef, type PointerEvent, type ReactNode } from "react";
import { useT } from "../i18n";
import { IconClose } from "./icons";
import { StageArt, type StageTone } from "./stage/StageArt";
import "./stage/stage.css";
import "./popups.css";

/** The top of a result pop-up: the draw's own scene. Dragging it down closes the card, as the button does, unless it is `fixed`. */
export function PopupHero({ tone, slim = false, fixed = false, onClose, children }: { tone: StageTone; slim?: boolean; fixed?: boolean; onClose: () => void; children: ReactNode }) {
  const t = useT();
  const from = useRef<number | null>(null);
  const card = (e: PointerEvent<HTMLElement>) => e.currentTarget.parentElement;
  function move(e: PointerEvent<HTMLElement>) {
    if (from.current === null) return;
    card(e)?.style.setProperty("translate", `0 ${Math.max(0, e.clientY - from.current)}px`);
  }
  function end(e: PointerEvent<HTMLElement>) {
    if (from.current === null) return;
    const far = e.type === "pointerup" && e.clientY - from.current > 90;
    from.current = null;
    if (far) onClose();
    else card(e)?.style.removeProperty("translate");
  }
  return (
    <header
      className={`stage phero${slim ? " phero--slim" : ""}${fixed ? " phero--fixed" : ""}`} data-tone={tone}
      onPointerDown={(e) => { if (!fixed && !(e.target as Element).closest("button, a, input")) { from.current = e.clientY; e.currentTarget.setPointerCapture?.(e.pointerId); } }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    >
      <StageArt tone={tone} />
      {fixed ? null : <span className="phero__grip" aria-hidden="true" />}
      <button type="button" className="phero__close" onClick={onClose} aria-label={t("r.close")}><IconClose /></button>
      {children}
    </header>
  );
}
