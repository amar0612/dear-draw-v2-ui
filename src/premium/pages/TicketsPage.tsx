import { useState } from "react";
import { Link } from "react-router";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { useSettleDraws } from "../../seller/settle";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { VoiceFinder } from "../components/VoiceFinder";
import { AddTickets, type AddWay } from "../desk/AddTickets";
import { StockRack } from "../desk/StockRack";
import { untilDraw } from "../draws";
import { usePageAction } from "../pageAction";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import { byDraw, countStock, type DrawGroup } from "../stock";
import { RETENTION_DAYS, usePremium, type SellerProfile } from "../store";
import "../desk/desk.css";
import "../desk/paper.css";
import "../desk/tickets.css";

const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };

/** What customers see for this draw. Selling or holding the last number takes the draw out of stock by itself. */
function online(g: DrawGroup, seller: SellerProfile): { on: boolean; text: string } {
  const { left, held } = countStock(g.batches);
  if (!seller.sharing) return { on: false, text: "Your shop is offline. Customers can't see these tickets." };
  if (seller.outOfStock) return { on: false, text: "You marked the whole shop out of stock." };
  if (!left) return { on: false, text: `${held ? "Everything is sold or on hold" : "All sold"}. Customers now see you as out of stock for this draw.` };
  if (!seller.loc) return { on: false, text: "Put your shop on the map so customers can find these." };
  return { on: true, text: `Customers can see ${left} ${left === 1 ? "number" : "numbers"} for this draw.` };
}

/** The seller's tickets on their own page, one draw at a time. */
export function TicketsPage() {
  const now = useNow(30_000).getTime();
  const { seller } = usePremium();
  const [adding, setAdding] = useState<AddWay | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  useSettleDraws(now);
  usePageAction((a) => { if (a === "add") setAdding("scan"); });

  const groups = byDraw(seller.batches);
  const upcoming = groups.filter((g) => g.at > now);
  const past = groups.filter((g) => g.at <= now).reverse();
  const shown = upcoming.find((g) => g.key === picked) ?? upcoming[0];
  const c = countStock(upcoming.flatMap((g) => g.batches));
  const status = shown ? online(shown, seller) : null;

  return (
    <div className="premium-page desk tix">
      <DashboardTabs side="seller" />
      <section className="tix__top" aria-labelledby="tix-title">
        <svg viewBox="0 0 360 96" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <path d="M-10 14 Q180 50 370 14" fill="none" stroke="#d9ab4e" strokeWidth="3" />
          {[[34, 21, "#ffd05c"], [94, 29, "#e27a9e"], [154, 32, "#8b83e8"], [214, 32, "#ffd05c"], [274, 28, "#e27a9e"], [330, 20, "#8b83e8"]].map(([x, y, f], i) => (
            <g key={i} transform={`translate(${x} ${y})`}><g className="tix__swing"><path d="M-21 0h42v52h-42z" fill="#fff6df" /><path d="M-21 0h42v14h-42z" fill={String(f)} /><path d="M-13 24h26M-13 32h26M-13 40h16" stroke="#c9ae78" strokeWidth="3" strokeLinecap="round" /><path d="M-4-6h8v11h-8z" fill="#8a5a2c" /></g></g>
          ))}
        </svg>
        <h1 id="tix-title">Your tickets</h1>
        <dl>
          <div><dt>Left</dt><dd data-testid="tix-left">{c.left}</dd></div>
          <div data-part="hold"><dt>On hold</dt><dd>{c.held}</dd></div>
          <div data-part="sold"><dt>Sold</dt><dd data-testid="tix-sold">{c.sold}</dd></div>
        </dl>
        {c.held ? <Link to="/premium/on-hold" className="btn">See tickets on hold</Link> : null}
      </section>

      {shown && status ? (
        <>
          <VoiceFinder batches={seller.batches} now={now} />
          <div className="tix__draws" role="group" aria-label="Draw">
            {upcoming.map((g) => {
              const n = countStock(g.batches);
              return (
                <button type="button" key={g.key} data-tone={TONE[g.slot]} aria-pressed={g.key === shown.key} onClick={() => setPicked(g.key)}>
                  <b>{SLOT_LABEL[g.slot].replace("Dear ", "")}</b><small>{formatDrawDate(g.date, "short")}</small><em>{n.left ? `${n.left} left` : "Sold out"}</em>
                </button>
              );
            })}
          </div>
          <div className="tix__status" data-on={status.on || undefined} role="status" data-testid="draw-status">
            <i aria-hidden="true" /><span><strong>{SLOT_LABEL[shown.slot]} · {untilDraw(shown.at - now)}</strong>{status.text}</span>
          </div>
          <section className="racks" id="tix-stock" aria-label={`${SLOT_LABEL[shown.slot]} tickets`}>
            <StockRack batches={shown.batches} now={now} tone={TONE[shown.slot]} />
          </section>
          <button type="button" className="btn btn--primary tix__add" onClick={() => setAdding("scan")}>Add more tickets</button>
        </>
      ) : (
        <div className="racks">
          <div className="racks__empty">
            <div className="racks__line" aria-hidden="true"><i /><i /><i /><i /></div>
            <p>You have no tickets for the next draws.</p>
            <button type="button" className="btn btn--primary" onClick={() => setAdding("scan")}>Add tickets</button>
          </div>
        </div>
      )}

      {past.length ? (
        <details className="stock-past racks">
          <summary>Past draws ({past.length})</summary>
          {past.map((g) => (
            <section key={g.key} className="tix__past"><h2>{SLOT_LABEL[g.slot]} <span>{formatDrawDate(g.date, "short")}</span></h2><StockRack batches={g.batches} now={now} tone={TONE[g.slot]} /></section>
          ))}
        </details>
      ) : null}
      <p className="card__meta tix__foot">At draw time, tickets not marked sold go to your Shop ledger as unsold. Past draws are deleted after {RETENTION_DAYS} days.</p>
      <DemoNotice />
      {adding ? <AddTickets way={adding} onClose={() => setAdding(null)} /> : null}
    </div>
  );
}
