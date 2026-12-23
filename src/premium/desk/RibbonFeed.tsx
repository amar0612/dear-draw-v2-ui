import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { IconClose } from "../../components/icons";
import { ledgerFeed, type FeedItem } from "../../seller/feed";
import type { BundleOutcome } from "../../seller/domain";
import type { ShopLedger } from "../../seller/store";
import { istDate } from "../draws";
import type { StockBatch } from "../receipt";
import "./ribbon.css";

const STEP_MS = 3800;
const AWAY = 90;
const GONE = "dd.feed.gone";
const still = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const clock = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });

/** Lines put away today. They stay in the ledger; tomorrow starts afresh. */
function readGone(day: string): string[] {
  try {
    const x = JSON.parse(localStorage.getItem(GONE) ?? "null") as { day?: string; ids?: string[] } | null;
    return x?.day === day && Array.isArray(x.ids) ? x.ids : [];
  } catch { return []; }
}

function Strip({ x, hidden, onAway, onHold }: { x: FeedItem; hidden?: boolean; onAway: () => void; onHold: (held: boolean) => void }) {
  const from = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const away = (dir: number) => { setLeaving(true); setDx(dir * 480); setTimeout(() => { onHold(false); onAway(); }, still() ? 0 : 220); };
  const down = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as Element).closest("button")) return;
    from.current = e.clientX;
    setDragging(true);
    onHold(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const up = (keep: boolean) => {
    if (from.current === null) return;
    from.current = null;
    setDragging(false);
    if (!keep && Math.abs(dx) > AWAY) { away(Math.sign(dx)); return; }
    setDx(0);
    onHold(false);
  };
  return (
    <li className="satin" data-kind={x.kind} data-drag={dragging || undefined} aria-hidden={hidden || undefined} inert={hidden}
      style={dx ? { transform: `translateX(${dx}px)`, opacity: leaving ? 0 : 1 - Math.min(Math.abs(dx) / 320, 0.7) } : undefined}
      onPointerDown={down} onPointerMove={(e) => { if (from.current !== null) setDx(e.clientX - from.current); }} onPointerUp={() => up(false)} onPointerCancel={() => up(true)}>
      <span><b>{x.text}</b><small>{clock.format(x.at)}</small></span>
      <strong>{x.amount}</strong>
      <button type="button" onClick={() => away(1)} aria-label={`Clear: ${x.text}`}><IconClose aria-hidden="true" /></button>
    </li>
  );
}

/** What happened in the shop today, as satin ribbons passing upwards, two in view. Swiping one sideways clears it from here only. */
export function RibbonFeed({ today, now, rows, ledger, batches }: { today: string; now: number; rows: BundleOutcome[]; ledger: ShopLedger; batches: StockBatch[] }) {
  const [gone, setGone] = useState<{ day: string; ids: string[] }>(() => ({ day: today, ids: readGone(today) }));
  const [top, setTop] = useState(0);
  const [moved, setMoved] = useState(false);
  const [all, setAll] = useState(still);
  const [held, setHeld] = useState(false);
  const items = useMemo(() => {
    const cleared = gone.day === today ? gone.ids : [];
    return ledgerFeed(rows, ledger.bundles, batches, ledger.credit, now, 500, ledger.history).filter((x) => istDate(x.at) === today && !cleared.includes(x.id));
  }, [rows, ledger, batches, now, today, gone]);
  const n = items.length;
  const moves = n > 2;
  useEffect(() => {
    if (!moves || all || held) return;
    const id = setInterval(() => { if (!document.hidden) { setTop((t) => (t + 1) % n); setMoved(true); } }, STEP_MS);
    return () => clearInterval(id);
  }, [moves, all, held, n]);
  if (!n) return null;

  const clear = (id: string) => {
    const next = { day: today, ids: [...(gone.day === today ? gone.ids : []), id] };
    try { localStorage.setItem(GONE, JSON.stringify(next)); } catch { /* cleared for this visit only */ }
    setMoved(false);
    setGone(next);
  };
  const at = (i: number) => items[(i + n) % n] as FeedItem;
  const open = all || !moves;
  const lead = top % n;
  const shown = open ? items : [...(moved ? [at(lead - 1)] : []), at(lead), at(lead + 1)];
  return (
    <section className="satins" aria-labelledby="ribbons-title" data-testid="ribbons" onPointerEnter={(e) => { if (e.pointerType === "mouse") setHeld(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setHeld(false); }} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <header><h2 id="ribbons-title">Today in your shop</h2>{moves ? <button type="button" onClick={() => { setAll(!all); setMoved(false); }}>{all ? "Show two" : `See all ${n}`}</button> : null}</header>
      <div className="satins__view" data-all={open || undefined}>
        <ul key={open ? "all" : top} data-up={(!open && moved) || undefined}>
          {shown.map((x, i) => <Strip key={x.id} x={x} hidden={!open && moved && i === 0} onAway={() => clear(x.id)} onHold={setHeld} />)}
        </ul>
      </div>
      <p>Swipe a ribbon sideways to clear it. Your ledger keeps the record.</p>
    </section>
  );
}
