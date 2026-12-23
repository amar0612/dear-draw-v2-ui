import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { formatDrawDate } from "../domain/time";
import { istDate } from "../premium/draws";
import type { FeedItem, FeedKind } from "./feed";
import "./feed.css";

const VISIBLE = 3;
const STEP_MS = 2800;

const ART: Record<FeedKind, ReactNode> = {
  sale: <><rect x="4" y="11" width="32" height="18" rx="3" fill="#ffd873" /><path d="M14 11v18" stroke="#8a5a10" strokeWidth="2" strokeDasharray="3 3" /><path d="M19 20l4 4 8-8" fill="none" stroke="#17663f" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" /></>,
  credit: <><rect x="7" y="4" width="26" height="32" rx="3" fill="#c7364b" /><rect x="12" y="4" width="21" height="32" rx="2" fill="#fff6df" /><path d="M16 13h13M16 20h13M16 27h8" stroke="#a02638" strokeWidth="2.500" /></>,
  paid: <><rect x="4" y="10" width="32" height="20" rx="3" fill="#48b883" /><circle cx="20" cy="20" r="6" fill="#d9ffe9" /><path d="M8 14v12M32 14v12" stroke="#d9ffe9" strokeWidth="2" /></>,
  win: <><path d="M10 5h20v9a10 10 0 0 1-20 0z" fill="#ffd34d" /><path d="M10 8H4c0 7 3 9 7 9M30 8h6c0 7-3 9-7 9" fill="none" stroke="#ffd34d" strokeWidth="3" /><path d="M18 23h4v6h6v6H12v-6h6z" fill="#e2a63a" /></>,
  return: <><rect x="12" y="14" width="24" height="18" rx="3" fill="#8bd4f5" /><path d="M14 5L5 13l9 8M6 13h16a8 8 0 0 1 8 8" fill="none" stroke="#dff5ff" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" /></>,
  stock: <><path d="M5 13l15-7 15 7v17l-15 6-15-6z" fill="#d9964a" /><path d="M5 13l15 6 15-6M20 19v17" fill="none" stroke="#6b3d10" strokeWidth="2" /></>,
  close: <path d="M5 28l9-9 7 6L34 10M25 9h10v10" fill="none" stroke="#6ff0ae" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />,
  loss: <path d="M5 11l9 9 7-6 13 15M25 30h10V20" fill="none" stroke="#ff9d8f" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />
};
const stillPhone = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function ago(at: number, now: number): string {
  const min = Math.max(0, Math.floor((now - at) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return formatDrawDate(istDate(at), "short");
}

/** The shop's latest events, moving up one at a time. It waits while someone reads or touches it. */
export function LedgerFeed({ items, now, onOpen }: { items: FeedItem[]; now: number; onOpen: (bundle: string) => void }) {
  const moves = items.length > VISIBLE;
  const [top, setTop] = useState(0);
  const [stopped, setStopped] = useState(stillPhone);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!moves || stopped || held) return;
    const id = setInterval(() => { if (!document.hidden) setTop((x) => (x + 1) % items.length); }, STEP_MS);
    return () => clearInterval(id);
  }, [moves, stopped, held, items.length]);

  // Stopped by hand, the whole list is there to scroll.
  const shown = !moves || stopped ? items : Array.from({ length: VISIBLE }, (_, i) => items[(top + i) % items.length] as FeedItem);
  return (
    <section className="tape" aria-labelledby="tape-title" data-testid="sl-feed">
      <header>
        <h2 id="tape-title">{stopped || !moves ? null : <i aria-hidden="true" />}Shop feed</h2>
        {moves ? <button type="button" onClick={() => setStopped(!stopped)}>{stopped ? "Play" : "Pause and see all"}</button> : null}
      </header>
      <ul style={{ "--rows": Math.min(items.length, VISIBLE) } as CSSProperties} data-all={stopped || undefined}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        {shown.map((x) => {
          const body = <><svg viewBox="0 0 40 40" aria-hidden="true">{ART[x.kind]}</svg><span><b>{x.text}</b><small>{ago(x.at, now)}</small></span><strong data-kind={x.kind}>{x.amount}</strong></>;
          const { bundle } = x;
          return <li key={stopped ? x.id : `${x.id}-${top}`}>{bundle ? <button type="button" onClick={() => onOpen(bundle)}>{body}</button> : <div>{body}</div>}</li>;
        })}
      </ul>
    </section>
  );
}
