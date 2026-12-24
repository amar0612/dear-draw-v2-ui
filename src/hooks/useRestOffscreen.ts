import { useEffect, type RefObject } from "react";

/** Pauses the decorative animations inside an element while it is scrolled out of view (`[data-rest]` in global.css). */
export function useRestOffscreen(ref: RefObject<Element | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const eye = new IntersectionObserver((all) => { for (const e of all) el.toggleAttribute("data-rest", !e.isIntersecting); });
    eye.observe(el);
    return () => eye.disconnect();
  }, [ref]);
}
