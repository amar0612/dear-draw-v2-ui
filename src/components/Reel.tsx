import { useEffect, useRef, type KeyboardEvent } from "react";
import { IconChevronDown, IconChevronUp } from "./icons";

const ROW = 44;

/**
 * A rotating block for picking one preset value. Scroll or swipe it, use the
 * arrows, or the arrow keys. The first row is "—" (none).
 */
export function Reel({ label, options, value, onChange, testId }: { label: string; options: readonly string[]; value: string | null; onChange: (v: string | null) => void; testId?: string }) {
  const rows = ["—", ...options];
  const index = value === null ? 0 : Math.max(0, rows.indexOf(value));
  const ref = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fromScroll = useRef(false);

  // Keep the drum lined up with the value when it changes from the buttons or keys.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (fromScroll.current) { fromScroll.current = false; return; }
    el.scrollTo?.({ top: index * ROW, behavior: "smooth" });
  }, [index]);

  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);

  const pick = (i: number) => {
    const clamped = Math.min(rows.length - 1, Math.max(0, i));
    onChange(clamped === 0 ? null : rows[clamped] ?? null);
  };

  const onScroll = () => {
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.round(el.scrollTop / ROW);
      if (i !== index) { fromScroll.current = true; pick(i); }
    }, 90);
  };

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key];
    if (step) { e.preventDefault(); pick(index + step); }
    else if (e.key === "Home") { e.preventDefault(); pick(0); }
    else if (e.key === "End") { e.preventDefault(); pick(rows.length - 1); }
  };

  return (
    <div className="reel" data-testid={testId}>
      <button type="button" className="reel__step" tabIndex={-1} aria-hidden="true" onClick={() => pick(index - 1)}>
        <IconChevronUp />
      </button>
      <div
        className="reel__window"
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={index}
        aria-valuemin={0}
        aria-valuemax={rows.length - 1}
        aria-valuetext={value ?? "none"}
        onKeyDown={onKey}
      >
        <div className="reel__track" ref={ref} onScroll={onScroll}>
          <div className="reel__pad" />
          {rows.map((r, i) => (
            <div key={r} className={`reel__row${i === index ? " is-on" : ""}${i === 0 ? " is-none" : ""}`} onClick={() => pick(i)} aria-hidden="true">
              {r}
            </div>
          ))}
          <div className="reel__pad" />
        </div>
      </div>
      <button type="button" className="reel__step" tabIndex={-1} aria-hidden="true" onClick={() => pick(index + 1)}>
        <IconChevronDown />
      </button>
    </div>
  );
}
