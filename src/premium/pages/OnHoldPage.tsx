import { Link } from "react-router";
import { IconCheck } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { DEFAULT_PRICE, formatRupees } from "../../ledger/domain";
import { useSettleDraws } from "../../seller/settle";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { drawInstant, untilDraw } from "../draws";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { SLOT_LABEL } from "../receipt";
import { allHeld, byDraw, heldIn, markLeft, markSold } from "../stock";
import { usePremium } from "../store";
import "../desk/desk.css";
import "../desk/paper.css";
import "../desk/tickets.css";

const pad = (n: number) => String(n).padStart(5, "0");
const time = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Tickets put aside for someone, pinned to a board until they are sold or the draw comes. */
export function OnHoldPage() {
  const now = useNow(30_000).getTime();
  const { batches } = usePremium().seller;
  useSettleDraws(now);
  const held = allHeld(batches, now);
  const groups = byDraw(batches.filter((b) => drawInstant(b.drawDate, b.slot) > now && heldIn(b).length));
  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <section className="board" aria-labelledby="hold-title" data-testid="hold-board">
        <header>
          <h1 id="hold-title">Tickets on hold</h1>
          <p>{held.length ? "Customers can't see these. Tap Sold when they are collected." : "Nothing is on hold now."}</p>
        </header>
        {groups.map((g) => (
          <section key={g.key} aria-label={SLOT_LABEL[g.slot]}>
            <h2>{SLOT_LABEL[g.slot]} · {formatDrawDate(g.date, "short")}<span>Counted as unsold {untilDraw(g.at - now)}</span></h2>
            <ul>
              {held.filter((h) => h.batch.slot === g.slot && h.batch.drawDate === g.date).map(({ batch: b, hold }) => (
                <li key={`${b.id}-${hold.n}`} data-testid="held">
                  <p><small>{b.series}</small><b>{pad(hold.n)}</b></p>
                  <p className="board__who"><strong>{hold.who ? `For ${hold.who}` : "No name"}</strong>since {time(hold.at)}</p>
                  <p className="board__price"><b>{formatRupees(b.perNumber * (hold.price ?? DEFAULT_PRICE))}</b><span>{b.perNumber} {b.perNumber === 1 ? "ticket" : "tickets"} × {formatRupees(hold.price ?? DEFAULT_PRICE)}</span></p>
                  <button type="button" className="btn choices__sold" aria-label={`${b.series} ${pad(hold.n)} sold`} onClick={() => { haptic(HAPTIC_SOLD); markSold(b.id, hold.n); }}><IconCheck aria-hidden="true" /> Sold</button>
                  <button type="button" className="btn" aria-label={`Take ${b.series} ${pad(hold.n)} off hold`} onClick={() => { haptic(HAPTIC_TAP); markLeft(b.id, hold.n); }}>Take off hold</button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {held.length ? null : <Link to="/premium/tickets" className="btn btn--primary">Go to your tickets</Link>}
      </section>
      <p className="card__meta tix__foot">If a ticket is still on hold when the draw starts, it goes to your Shop ledger as unsold.</p>
      <DemoNotice />
    </div>
  );
}
