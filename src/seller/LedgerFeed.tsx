import { useEffect, useState, type CSSProperties } from "react";
import { formatDrawDate } from "../domain/time";
import { istDate } from "../premium/draws";
import type { FeedItem } from "./feed";
import "./feed.css";

const STEP_MS = 3600;

const stillPhone = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function ago(at: number, now: number): string {
  const min = Math.max(0, Math.floor((now - at) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return formatDrawDate(istDate(at), "short");
}

/** The shop's latest events, moving up one at a time. It waits while someone reads or touches it. */
export function LedgerFeed({ items, now, rows = 1, onOpen }: { items: FeedItem[]; now: number; /** Lines in view at a time. */ rows?: number; onOpen: (bundle: string) => void }) {
  const moves = items.length > rows;
  const [top, setTop] = useState(0);
  const [stopped, setStopped] = useState(stillPhone);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!moves || stopped || held) return;
    const id = setInterval(() => { if (!document.hidden) setTop((x) => (x + 1) % items.length); }, STEP_MS);
    return () => clearInterval(id);
  }, [moves, stopped, held, items.length]);

  // Stopped by hand, the whole list is there to scroll.
  const shown = !moves || stopped ? items : Array.from({ length: rows }, (_, i) => items[(top + i) % items.length] as FeedItem);
  return (
    <section className="tape" aria-labelledby="tape-title" data-testid="sl-feed">
      <header>
        <h2 id="tape-title">Latest in your shop</h2>
        {moves ? <button type="button" onClick={() => setStopped(!stopped)}>{stopped ? "Play" : "See all"}</button> : null}
      </header>
      <ul style={{ "--rows": Math.min(items.length, rows) } as CSSProperties} data-all={stopped || undefined} data-many={rows > 1 || undefined}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        {shown.map((x) => {
          const body = <><i aria-hidden="true" /><span><b>{x.text}</b><small>{ago(x.at, now)}</small></span><strong data-kind={x.kind}>{x.amount}</strong></>;
          const { bundle } = x;
          return <li key={stopped ? x.id : `${x.id}-${top}`}>{bundle ? <button type="button" onClick={() => onOpen(bundle)}>{body}</button> : <div>{body}</div>}</li>;
        })}
      </ul>
    </section>
  );
}
