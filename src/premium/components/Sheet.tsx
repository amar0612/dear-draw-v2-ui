import { useId, useRef, type ReactNode } from "react";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { createPortal } from "react-dom";
import { IconClose } from "../../components/icons";
import "./sheet.css";

/** A pop-up under a painted shop sign. `foot` stays in view while the rest scrolls; `top` keeps typing boxes above a phone keyboard; `plain` drops the painted sign for the ledger. */
export function Sheet({ title, eyebrow, onClose, children, foot, top, plain, testId }: { title: ReactNode; eyebrow?: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; top?: boolean; plain?: boolean; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useDialogFocus(ref, onClose);
  return createPortal(
    <div className={`popup-scrim${top ? " popup-scrim--top" : ""}`} onClick={onClose}>
      <div className={`popup signed${plain ? " banked" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()} data-testid={testId}>
        <header className="signed__sign">
          {eyebrow ? <p>{eyebrow}</p> : null}
          <h2 id={id}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><IconClose /></button>
        </header>
        <div className="signed__body">{children}</div>
        {foot ? <footer className="signed__foot">{foot}</footer> : null}
      </div>
    </div>,
    document.body
  );
}
