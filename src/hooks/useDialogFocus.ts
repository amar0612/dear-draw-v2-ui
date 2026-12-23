import { useEffect, useRef, type RefObject } from "react";

/** Dialogs open now, newest last. Escape closes only the one on top. */
const stack: object[] = [];

/**
 * Focuses a dialog once when it opens, closes it on Escape, and gives focus
 * back when it goes. `onClose` is read when needed: a parent that re-renders
 * must not move focus, because on phones that makes the keyboard flicker.
 */
export function useDialogFocus(target: RefObject<HTMLElement | null>, onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; }, [onClose]);
  useEffect(() => {
    const me = {};
    stack.push(me);
    const previous = document.activeElement as HTMLElement | null;
    target.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && stack.at(-1) === me) latest.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, [target]);
}
