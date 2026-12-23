import { useState } from "react";
import { IconCheck } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { formatRupees, round2 } from "../../ledger/domain";
import { creditItems, REMIND_DAYS, remindLater, type CreditItem } from "../../seller/credits";
import { Guard } from "../../seller/desks/Guard";
import { NameIt } from "../../seller/desks/forms";
import { useGuard } from "../../seller/desks/view";
import { TodayStream } from "../../seller/MoneyStream";
import { creditTotals } from "../../seller/stream";
import { useBook } from "../../seller/useBook";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { istDate } from "../draws";
import "../desk/paper.css";
import "../desk/credit.css";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

type Side = "customer" | "supplier";
const PAGE = 20;
const days = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400_000));

function Card({ x, now }: { x: CreditItem; now: number }) {
  const guard = useGuard();
  const today = istDate(now);
  const [typing, setTyping] = useState(false);
  const [more, setMore] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const mine = x.kind === "customer";
  const age = days(x.date, today);
  // What can still be paid on this one. Its due may be lower, when an older payment covers part of it.
  const open = round2(x.amount - x.paid);
  const put = (amount: number) => guard(x.back !== undefined ? { kind: "pay", bundle: x.bundle?.id ?? "", amount: x.back } : x.kind === "refund" ? { kind: "refund", bundle: x.id, yes: amount > 0 } : { kind: "pay", amount, ...(x.credit ? { credit: x.id } : { bundle: x.id }) }, () => { setTyping(false); setMore(""); });
  const add = () => {
    const n = Number(more.replace(/[,₹\s]/g, ""));
    if (!more.trim() || !Number.isFinite(n) || n <= 0 || round2(n) > open) return setMsg(`Type an amount up to ${formatRupees(open)}.`);
    setMsg(null);
    put(round2(x.paid + n));
  };
  return (
    <li className="owe" data-late={x.late || undefined} data-testid="credit-item">
      <div className="owe__head">
        <div><h3>{x.party || (mine ? "Unknown customer" : "No name")}</h3><p>{x.text}</p></div>
        <strong>{formatRupees(x.due || x.amount)}</strong>
      </div>
      {x.kind === "customer" ? <NameIt who={x.party || undefined} onSave={(who, done) => guard({ kind: "party", credit: x.id, who }, done)} /> : null}
      <p className="owe__when">
        {x.due ? <>{formatDrawDate(x.date, "short")}, {age === 0 ? "today" : age === 1 ? "1 day ago" : `${age} days ago`}{x.paid ? `. ${formatRupees(x.paid)} of ${formatRupees(x.amount)} paid` : ""}</> : <><IconCheck aria-hidden="true" /> {x.kind === "refund" ? "Refund received" : "Fully paid"}</>}
      </p>
      {x.due ? (
        <>
          {typing ? (
            <form className="owe__part" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
              <label className="field"><span className="field__label">{mine ? "They paid now ₹" : "You paid now ₹"}</span><input className="input" inputMode="decimal" autoComplete="off" value={more} onChange={(e) => setMore(e.target.value)} data-testid="part-amount" /></label>
              <button type="submit" className="btn btn--primary">Check</button>
              {msg ? <p className="field__error" role="alert">{msg}</p> : null}
            </form>
          ) : (
            <div className="owe__do">
              <button type="button" className="btn btn--primary" onClick={() => put(x.amount)}>{x.kind === "refund" ? "I got this refund" : "All paid"}</button>
              {x.kind === "refund" ? null : <button type="button" className="btn" onClick={() => setTyping(true)}>Part paid</button>}
            </div>
          )}
          {x.late ? <button type="button" className="owe__later" onClick={() => remindLater(x, now)}>Remind me in {REMIND_DAYS} days</button> : <p className="owe__next">Reminder on {formatDrawDate(x.remindOn, "short")}</p>}
        </>
      ) : <button type="button" className="owe__later" onClick={() => put(0)}>This was a mistake</button>}
    </li>
  );
}

/** Everything sold or bought on credit, until it is settled. The tab's icon blinks when one has waited a week. */
export function CreditPage() {
  const now = useNow(60_000).getTime();
  const { ledger, rows, sold } = useBook(now);
  const [side, setSide] = useState<Side>("customer");
  const [settled, setSettled] = useState(false);
  const [more, setMore] = useState(1);
  const all = creditItems(ledger, now);
  const of = (s: Side) => all.filter((x) => (s === "customer") === (x.kind === "customer"));
  const due = creditTotals(ledger, now);
  const mine = of(side);
  const open = mine.filter((x) => x.due > 0).sort((a, b) => Number(b.late) - Number(a.late) || a.date.localeCompare(b.date));
  const list = settled ? mine.filter((x) => !x.due).reverse() : open;
  const late = all.filter((x) => x.late).length;
  const pick = (s: Side) => { setSide(s); setSettled(false); setMore(1); };

  return (
    <Guard>
      <div className="premium-page desk khata">
        <DashboardTabs side="seller" />
        <section className="khata__top" aria-labelledby="khata-title">
          <h1 id="khata-title">Credit book</h1>
          <div className="khata__scale" role="group" aria-label="Whose credit">
            <button type="button" aria-pressed={side === "customer"} onClick={() => pick("customer")}><span>Customers owe you</span><b data-testid="credit-in">{formatRupees(due.customers)}</b></button>
            <button type="button" aria-pressed={side === "supplier"} onClick={() => pick("supplier")}><span>You owe agencies</span><b data-testid="credit-out">{formatRupees(due.agencies)}</b></button>
          </div>
          <p role="status" data-late={late || undefined}>{late ? `${late} ${late === 1 ? "has" : "have"} waited a week or more. The Credit icon blinks until you settle or put off each one.` : "Nothing has waited a week."}</p>
        </section>
        {side === "supplier" && due.refunds > 0 ? <p className="khata__back">Agencies owe you <strong>{formatRupees(due.refunds)}</strong> in refunds for returned tickets.</p> : null}
        <div className="khata__tabs" role="group" aria-label="Settled or not">
          <button type="button" aria-pressed={!settled} onClick={() => { setSettled(false); setMore(1); }}>To settle {open.length}</button>
          <button type="button" aria-pressed={settled} onClick={() => { setSettled(true); setMore(1); }}>Settled {mine.length - open.length}</button>
        </div>
        {list.length ? <ul className="khata__list">{list.slice(0, more * PAGE).map((x) => <Card key={x.id} x={x} now={now} />)}</ul> : (
          <p className="khata__none">{settled ? "Credits that are fully paid are kept here." : side === "customer" ? "No customer owes you. A sale marked on credit shows here by itself." : "You owe no agency. Tickets bought on credit show here by themselves."}</p>
        )}
        {list.length > more * PAGE ? <button type="button" className="btn khata__more" onClick={() => setMore(more + 1)}>Show {Math.min(PAGE, list.length - more * PAGE)} more</button> : null}
        <TodayStream at="credit" rows={rows} sold={sold} now={now} />
        <DemoNotice />
      </div>
    </Guard>
  );
}
