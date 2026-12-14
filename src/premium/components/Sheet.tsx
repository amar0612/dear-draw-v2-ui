import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "../../components/icons";

export function Sheet({ title, eyebrow, onClose, children, testId }: { title: ReactNode; eyebrow?: ReactNode; onClose: () => void; children: ReactNode; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);
  return createPortal(
    <div className="popup-scrim" onClick={onClose}>
      <div className="popup hud" role="dialog" aria-modal="true" aria-labelledby="premium-sheet-title" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()} data-testid={testId}>
        <div className="popup__head">
          <div>
            {eyebrow ? <p className="hud-label">{eyebrow}</p> : null}
            <h2 className="popup__title" id="premium-sheet-title">
              {title}
            </h2>
          </div>
          <button type="button" className="btn btn--ghost popup__close" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
