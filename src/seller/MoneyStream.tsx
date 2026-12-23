import { Link } from "react-router";
import { IconAlert, IconCheck } from "../components/icons";
import { formatRupees, round2 } from "../ledger/domain";
import type { StockBatch } from "../premium/receipt";
import { istDate } from "../premium/draws";
import { plural, plusMinus, type SoldLine } from "./book";
import type { BundleOutcome } from "./domain";
import { disagreements, soldText, streamOf, type Stream } from "./stream";
import "./stream.css";

type Page = "tickets" | "today" | "prizes" | "credit" | "ledger";
const minus = (n: number) => (n ? `−${formatRupees(n)}` : formatRupees(0));
const plus = (n: number) => (n ? `+${formatRupees(n)}` : formatRupees(0));

/** The steps the money passes, one page each, down to the profit. */
export function StreamSteps({ s, at, today = false, keep = "" }: { s: Stream; at?: Page; today?: boolean; keep?: string }) {
  const book = (desk: string) => `/premium/shop-ledger${desk}${keep}`;
  const open = round2(s.customersOwe + s.refundsDue + s.prizesDue);
  const steps: { id: Page; name: string; text: string; value: string; to: string }[] = [
    { id: "tickets", name: "Tickets", text: `${plural(s.t.tickets)} bought`, value: minus(s.t.cost), to: today ? "/premium/tickets" : book("/bought") },
    { id: "today", name: today ? "Today" : "Sales", text: soldText(s.t), value: plus(round2(s.t.sales + s.t.refund)), to: today ? "/premium/today" : book("/sold") },
    { id: "prizes", name: "Prizes", text: s.winners ? `${plural(s.winners, "winning ticket")}` : "No winning tickets", value: plus(s.prizes), to: today ? "/premium/prizes" : book("/prizes") },
    { id: "credit", name: "Credit", text: s.youOwe ? `You still owe ${formatRupees(s.youOwe)}` : "You owe nothing on these", value: `${formatRupees(open)} to come`, to: today ? "/premium/credit" : book("/dues") },
    { id: "ledger", name: today ? "Ledger" : s.t.profit < 0 ? "Loss" : "Profit", text: "The final sum", value: plusMinus(s.t.profit), to: "/premium/shop-ledger" }
  ];
  return (
    <ol className="stream__steps">
      {steps.map((x) => (
        <li key={x.id} data-step={x.id} data-here={x.id === at || undefined}>
          <i aria-hidden="true" />
          {x.id === at ? <div aria-current="page"><span><b>{x.name}</b><small>{x.text}</small></span><strong data-testid={`stream-${x.id}`}>{x.value}</strong></div>
            : <Link to={x.to}><span><b>{x.name}</b><small>{x.text}</small></span><strong data-testid={`stream-${x.id}`}>{x.value}</strong></Link>}
        </li>
      ))}
    </ol>
  );
}

/** Says that every page gives the same figures, after adding them up a second way. */
export function StreamCheck({ rows, sold, batches, now }: { rows: BundleOutcome[]; sold: SoldLine[]; batches: StockBatch[]; now: number }) {
  const wrong = disagreements(rows, sold, batches, now);
  if (!wrong.length) return <p className="stream__ok" data-testid="stream-ok"><IconCheck aria-hidden="true" />Added up twice. Every page gives the same figures.</p>;
  return <div className="stream__off" role="status" data-testid="stream-off"><IconAlert aria-hidden="true" /><div><b>Some figures don't match</b><ul>{wrong.slice(0, 5).map((x) => <li key={x}>{x}</li>)}</ul></div></div>;
}

/** Today's money on its way to the ledger, the same on every seller page. */
export function TodayStream({ at, rows, sold, now }: { at?: Page; rows: BundleOutcome[]; sold: SoldLine[]; now: number }) {
  const today = istDate(now);
  const mine = rows.filter((r) => r.bundle.date === today);
  if (!mine.length) return null;
  const s = streamOf(mine, sold, now);
  return (
    <section className="stream" aria-labelledby="stream-title" data-testid="stream">
      <h2 id="stream-title">Today's money</h2>
      {s.draws ? <StreamSteps s={s} today {...(at ? { at } : {})} /> : null}
      {s.coming ? <p>{plural(s.coming)} for today's coming draws {s.coming === 1 ? "joins" : "join"} after each draw.</p> : null}
    </section>
  );
}

/** From profit to cash: what these draws should have left in the shop's hand by now. */
export function InHand({ s }: { s: Stream }) {
  const lines = ([["Customers still owe you", -s.customersOwe], ["Refunds still to come", -s.refundsDue], ["Prize money still to come", -s.prizesDue], ["You still owe agencies", s.youOwe]] as const).filter(([, n]) => n);
  return (
    <dl className="bank-lines" data-testid="in-hand">
      {lines.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n < 0 ? minus(-n) : plus(n)}</dd></div>)}
      <div className="bank-lines__total"><dt>{s.inHand < 0 ? "Paid out so far, more than came in" : "Should be in your hand"}</dt><dd>{formatRupees(Math.abs(s.inHand))}</dd></div>
    </dl>
  );
}
