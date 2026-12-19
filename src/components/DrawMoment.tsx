import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { useApiRuntime } from "../api/context";
import type { Result } from "../api/types";
import { displayVerification } from "../domain/drawView";
import { numberPath } from "../domain/numberHistory";
import { formatDrawDate, formatTime } from "../domain/time";
import { MockBadge, VerificationBadge } from "./Badges";
import { IconClose } from "./icons";
import { LiveNumber } from "./LiveNumber";

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Full-screen reveal of a published result: tiers in reverse contract order
 * (last tier first), ending on the first tier. It only ever receives a
 * published Result (see toDrawView), shows only its real entries, and can be
 * skipped or closed at any time. With reduced motion it opens on the final step.
 */
export function DrawMoment({ result, onClose }: { result: Result; onClose: () => void }) {
  const { mode } = useApiRuntime();
  const order = [...result.tiers].reverse(); // last tier first, first tier last
  const finalStep = order.length - 1;
  const [step, setStep] = useState(() => (prefersReducedMotion() ? finalStep : 0));
  const dialogRef = useRef<HTMLDivElement>(null);
  const tier = order[step];

  useEffect(() => {
    if (step >= finalStep) return;
    const big = (order[step]?.entries.length ?? 0) > 20;
    const t = setTimeout(() => setStep((s) => s + 1), big ? 2200 : 1500);
    return () => clearTimeout(t);
  }, [step, finalStep, order]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  if (!tier) return null;
  const isFinal = step >= finalStep;

  // Portalled to <body>: ancestors with backdrop-filter would otherwise confine a fixed overlay.
  return createPortal(
    <div className="moment" role="dialog" aria-modal="true" aria-labelledby="moment-title" ref={dialogRef} tabIndex={-1} data-testid="draw-moment">
      <div className="moment__stage">
        <div className="moment__top">
          <p className="hud-label">
            <span className="live-dot" aria-hidden="true" /> {result.draw_name} · {formatDrawDate(result.draw_date)}
            {result.scheduled_at ? ` · ${formatTime(result.scheduled_at, result.time_zone)}` : ""}
          </p>
          <button type="button" className="btn btn--ghost moment__close" onClick={onClose} aria-label="Close">
            <IconClose />
          </button>
        </div>

        <ol className="moment__pips" aria-label="Prize tiers">
          {order.map((t, i) => (
            <li key={t.id} className={i === step ? "is-active" : i < step ? "is-done" : ""} aria-current={i === step ? "step" : undefined}>
              <span className="visually-hidden">{t.label}</span>
            </li>
          ))}
        </ol>

        <h2 className="moment__tier" id="moment-title" key={`t-${tier.id}`}>
          {tier.label}
        </h2>

        {isFinal ? (
          <div className="moment__final" key="final">
            <span className="moment__burst" aria-hidden="true" />
            {tier.entries.map((e) => (
              <Link key={e} to={`${numberPath(e)}?from=${encodeURIComponent(result.draw_id)}`} className="number-link" onClick={onClose}>
                <LiveNumber value={e} testId="moment-headline" />
              </Link>
            ))}
            <div className="badge-row" style={{ justifyContent: "center" }}>
              <VerificationBadge verification={displayVerification(result)} />
              {mode === "mock" ? <MockBadge /> : null}
            </div>
          </div>
        ) : (
          <ul className={`moment__grid${tier.entries.length > 20 ? " moment__grid--dense" : ""}`} key={`g-${tier.id}`}>
            {tier.entries.map((e, i) => (
              <li key={`${e}-${i}`} style={{ "--i": Math.min(i, 60) } as CSSProperties}>
                {e}
              </li>
            ))}
          </ul>
        )}

        <div className="moment__actions">
          {isFinal ? (
            <Link className="btn btn--primary" to={`/draws/${encodeURIComponent(result.draw_id)}`} onClick={onClose}>
              View full result
            </Link>
          ) : (
            <button type="button" className="btn" onClick={() => setStep(finalStep)}>
              Skip to 1st prize
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
        {mode === "mock" ? <p className="moment__note">Synthetic demo data. Not a real lottery result.</p> : null}
      </div>
    </div>,
    document.body
  );
}
