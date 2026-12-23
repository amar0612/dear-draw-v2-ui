import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router";

/**
 * Brings a part of the page into view at once and lights it up for a moment.
 * It jumps rather than glides: a gliding scroll can be cut short on some
 * phones, which looks like a button that does nothing.
 */
export function goTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView?.({ block: "start", behavior: "auto" });
  if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    el.animate?.([{ outline: "4px solid #ffe3a1", outlineOffset: "2px" }, { outline: "4px solid transparent", outlineOffset: "10px" }], { duration: 1100, easing: "ease-out" });
  }
}

/** Runs what a header button asked for (`?do=add`), then clears it from the address so it can be tapped again. */
export function usePageAction(run: (action: string) => void) {
  const [params, setParams] = useSearchParams();
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  const action = params.get("do");
  useEffect(() => {
    if (!action) return;
    setParams({}, { replace: true });
    // After the shell has moved a newly opened page to its top.
    window.setTimeout(() => latest.current(action), 0);
  }, [action, setParams]);
}
