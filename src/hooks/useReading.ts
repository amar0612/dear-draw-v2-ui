import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** The section being read: the last one whose top has passed the reading line. Before the first, the first. */
export function sectionAt(tops: { id: string; top: number }[], line: number): string | undefined {
  let id = tops[0]?.id;
  for (const t of tops) if (t.top <= line) id = t.id;
  return id;
}

/** How far below the tabs the reading line sits: a card counts once its heading and first numbers are in view. */
const BELOW_TABS = 150;

/**
 * Keeps a row of tabs in step with the [data-tier] cards below it. The place
 * is measured from the tabs themselves on every scroll, so it is right in both
 * directions, at any screen size, and wherever the page was opened.
 */
export function useReading(root: RefObject<HTMLElement | null>, tabs: RefObject<HTMLElement | null>, first: string | undefined, watch: unknown): [string | undefined, (id: string) => void] {
  const [reading, setReading] = useState(first);
  // A tapped tab stays lit while the page glides to its card.
  const gliding = useRef(false);
  useEffect(() => {
    let frame = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const measure = () => {
      frame = 0;
      if (gliding.current || !root.current || !tabs.current) return;
      const line = tabs.current.getBoundingClientRect().bottom + BELOW_TABS;
      setReading(sectionAt([...root.current.querySelectorAll<HTMLElement>("[data-tier]")].map((el) => ({ id: el.dataset.tier ?? "", top: el.getBoundingClientRect().top })), line));
    };
    const settle = () => { gliding.current = false; measure(); };
    const onScroll = () => {
      if (gliding.current) { clearTimeout(rest); rest = setTimeout(settle, 140); }
      else if (!frame) frame = requestAnimationFrame(measure);
    };
    const byHand = () => { gliding.current = false; };
    frame = requestAnimationFrame(measure);
    // Capture: also hears a scrolling box around the page.
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("touchmove", byHand, { passive: true });
    window.addEventListener("wheel", byHand, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(rest);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("touchmove", byHand);
      window.removeEventListener("wheel", byHand);
    };
  }, [root, tabs, watch]);
  const hold = useCallback((id: string) => { gliding.current = true; setReading(id); }, []);
  return [reading, hold];
}
