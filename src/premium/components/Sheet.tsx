import { useId, useRef, type ReactNode } from "react";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { createPortal } from "react-dom";
import { IconClose } from "../../components/icons";
import "./sheet.css";

const stay = () => undefined;

/** A pop-up under a painted shop sign. `foot` stays in view while the rest scrolls; `top` keeps typing boxes above a phone keyboard; `plain` drops the painted sign for the ledger; `green` paints it for the customer side. */
export function Sheet({ title, eyebrow, onClose, children, foot, top, plain, green, testId }: { title: ReactNode; eyebrow?: ReactNode; /** Left out: it stays until the work in it is done. */ onClose?: () => void; children: ReactNode; foot?: ReactNode; top?: boolean; plain?: boolean; green?: boolean; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useDialogFocus(ref, onClose ?? stay);
  return createPortal(
    <div className={`popup-scrim${top ? " popup-scrim--top" : ""}`} onClick={onClose}>
      <div className={`popup signed${plain ? " banked" : ""}${green ? " signed--green" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()} data-testid={testId}>
        <header className="signed__sign">
          {eyebrow ? <p>{eyebrow}</p> : null}
          <h2 id={id}>{title}</h2>
          {onClose ? <button type="button" onClick={onClose} aria-label="Close"><IconClose /></button> : null}
        </header>
        <div className="signed__body">{children}</div>
        {foot ? <footer className="signed__foot">{foot}</footer> : null}
      </div>
    </div>,
    document.body
  );
}
