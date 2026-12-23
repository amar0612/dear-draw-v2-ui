import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatDrawDate } from "../../domain/time";
import { formatRupees } from "../../ledger/domain";
import { Sheet } from "../../premium/components/Sheet";
import { drawInstant, istDate } from "../../premium/draws";
import { plural, plusMinus, type SoldLine } from "../book";
import { changedAfterDraw, partyHistory, type BundleOutcome, type PartyBalance } from "../domain";
import { drawOf, rangeOf } from "../edits";
import type { ShopLedger } from "../store";
import { PurchaseForm, SaleForm } from "./forms";
import { NumberMarks } from "./NumberMarks";
import { Trail } from "./parts";
import { saleOf, toneOf } from "./view";

function Past({ edits }: { edits: ShopLedger["history"] }) {
  return edits.length ? <section className="bank-past"><h3>Earlier versions</h3><Trail edits={edits} /></section> : null;
}

/** The ledger is only read. A day still open is changed where the work is done; a locked one by asking the admin. */
function Change({ date, drawn, now, children }: { date: string; drawn: boolean; now: number; children: ReactNode }) {
  const [asking, setAsking] = useState(false);
  if (date >= istDate(now)) {
    return (
      <div className="bank-note">
        <p>{!drawn ? "Until the draw, sales and returns come from your Tickets page." : "Open for changes until 11:59 tonight, on today's summary."}</p>
        <Link className="btn" to={drawn ? "/premium/today" : "/premium/tickets"}>{drawn ? "Open summary" : "Open Tickets"}</Link>
      </div>
    );
  }
  return asking ? <><p className="bank__small">Change what is wrong. It goes to the admin, and nothing here changes until they say yes.</p>{children}</> : (
    <div className="bank-note"><p>Locked. Only the admin can change this day.</p><button type="button" className="btn" onClick={() => setAsking(true)} data-testid="ask-change">Ask for a change</button></div>
  );
}

export function BundleSheet({ r, now, ledger, onClose }: { r: BundleOutcome; now: number; ledger: ShopLedger; onClose: () => void }) {
  const b = r.bundle;
  const after = drawInstant(b.date, b.slot) <= now;
  return (
    <Sheet plain title={`${b.series} ${rangeOf(b)}`} eyebrow={drawOf(b)} onClose={onClose} testId="sl-sheet">
      <div className="sl-sheet">
        <dl className="sl-stats">
          {([["Tickets", `${r.tickets}`], [after ? "Sold" : "To sell", `${r.sold}`], ["Returned", `${r.returned}`], ["Kept", `${r.unsold}`], ["Cost", formatRupees(r.cost)], ["Refund", formatRupees(r.refund)], ["Sales", after ? formatRupees(r.sales) : "–"], ["Profit", r.status === "waiting" ? "–" : plusMinus(r.profit), r.status === "waiting" ? "" : toneOf(r.profit)]] as [string, string, string?][]).map(([k, v, t]) => (
            <div key={k} className="sl-stat"><dt>{k}</dt><dd className={t}>{v}</dd></div>
          ))}
        </dl>
        <p className="bank__small">From {b.supplier}, {plural(r.tickets)} at {b.buyPrice ? formatRupees(b.buyPrice) : "no price yet"}, {b.paid === "credit" ? "on credit" : "paid cash"}.</p>
        {r.firstToConfirm ? (
          <div className="bank-note"><p>{r.firstToConfirm.number} is the 1st prize number. Say on your Prizes page if you had series {r.firstToConfirm.series}.</p><Link className="btn" to="/premium/prizes">Open Prizes</Link></div>
        ) : b.first ? <p className="bank__small">1st prize series: {b.first.held ? (b.first.returned ? "returned to the agency" : b.first.unsold ? "kept" : "sold") : "not yours"}.</p> : null}
        {after && changedAfterDraw(b, (x) => drawInstant(x.date, x.slot)) ? <p className="sl-alert" data-testid="sl-flag">Unsold tickets were changed after the draw.</p> : null}
        <NumberMarks key={b.id} r={r} readOnly />
        <Change date={b.date} drawn={after} now={now}>
          <PurchaseForm key={`${b.supplier}${b.buyPrice}${b.sellPrice}${b.paid}`} b={b} />
          <h3 className="sl-sub">Sold, returned or kept</h3>
          <NumberMarks r={r} />
        </Change>
        <Past edits={ledger.history.filter((e) => e.item === b.id)} />
      </div>
    </Sheet>
  );
}

export function SaleSheet({ l, now, ledger, onClose }: { l: SoldLine; now: number; ledger: ShopLedger; onClose: () => void }) {
  return (
    <Sheet plain title={`${l.series} ${l.text}`} eyebrow={drawOf(l)} onClose={onClose} testId="sale-sheet">
      <div className="sl-sheet">
        <p className="sl-credit-total"><span className="sl-total__label">{plural(l.tickets)} × {formatRupees(l.price)}</span><b>{formatRupees(l.amount)}</b></p>
        <p className="bank__small">Sold to {l.who ?? "unknown customer"}, {l.due > 0 ? `${formatRupees(l.due)} still on credit` : "paid"}.</p>
        {l.batchId ? <Change date={l.date} drawn={drawInstant(l.date, l.slot) <= now} now={now}><SaleForm s={saleOf(l)} onDone={onClose} /></Change> : <p className="bank__small">These tickets are not on your Tickets page, so there is no sale to correct. Tickets sold are counted as what was not returned or kept.</p>}
        <Past edits={ledger.history.filter((e) => e.item === l.credit?.id || (e.item === l.bundle.id && e.label.startsWith(`${l.series} ${l.text} `)))} />
      </div>
    </Sheet>
  );
}

export function PartySheet({ p, ledger, onClose }: { p: PartyBalance; ledger: ShopLedger; onClose: () => void }) {
  return (
    <Sheet plain title={p.party} eyebrow={p.kind === "customer" ? "Customer" : "Agency"} onClose={onClose} testId="sl-party">
      <p className="sl-credit-total"><span className="sl-total__label">{p.kind === "customer" || p.balance < 0 ? "Owes you" : "You owe"}</span><b>{formatRupees(Math.abs(p.balance))}</b></p>
      <div className="bank-note"><p>Payments are written on your Credit page.</p><Link className="btn" to="/premium/credit">Open Credit</Link></div>
      <ul className="bank-hist">
        {partyHistory(p, ledger.credit, ledger.bundles).map((l) => <li key={l.id}><div><span><b>{l.text}</b><small>{formatDrawDate(l.date, "short")}</small></span><strong>{plusMinus(l.amount)}</strong></div></li>)}
      </ul>
    </Sheet>
  );
}
