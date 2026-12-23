import { useEffect, useRef, useState, type ReactNode } from "react";

/** A section whose opening animation waits until it is on screen. Its content is always there. */
export function Reveal({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (seen || !ref.current) return;
    const eye = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: "0px 0px -18% 0px" });
    eye.observe(ref.current);
    return () => eye.disconnect();
  }, [seen]);
  return <section ref={ref} className={`${className}${seen ? " is-seen" : ""}`}>{children}</section>;
}
