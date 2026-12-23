import { useEffect, useRef, type RefObject } from "react";

/**
 * Focuses a dialog once when it opens, closes it on Escape, and gives focus
 * back when it goes. `onClose` is read when needed: a parent that re-renders
 * must not move focus, because on phones that makes the keyboard flicker.
 */
export function useDialogFocus(target: RefObject<HTMLElement | null>, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    target.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") latest.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [target]);
}
