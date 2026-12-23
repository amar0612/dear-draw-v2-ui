import type { ReactNode } from "react";
import { Link } from "react-router";
import { IconChevronRight, IconMoon, IconSun } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { datesIn, formatRupees, round2 } from "../../ledger/domain";
import { drawInstant } from "../../premium/draws";
import { agencyPrices, before, bySlot, byWeekday, change, findings, share } from "../analysis";
import { BlackCard } from "../BlackCard";
import { customers, plural, plusMinus, prizeLines, type SoldLine } from "../book";
import { NamedBars, SalesBars, TicketRing, type Pair } from "../charts";
import { profitPath, shopTotals, type BundleOutcome } from "../domain";
import { stillToCome, type FeedItem } from "../feed";
import { InHand, StreamCheck, StreamSteps } from "../MoneyStream";
import { creditTotals, streamOf } from "../stream";
import { LedgerFeed } from "../LedgerFeed";
import { ProfitLine } from "../ProfitLine";
import { profitRows, type ProfitUnit } from "../tables";
import { NextReturns, type DeskProps } from "./desks";
import { DeskHead, None, PeriodBar, Statement } from "./parts";
import type { View } from "./view";

const HOME = "/premium/shop-ledger";

/** Sales and cost, by draw for one day, by day for a week, and by week for anything longer. */
function bars(drawn: BundleOutcome[], v: View): { items: Pair[]; unit: ProfitUnit } {
  const unit: ProfitUnit = v.span === "day" ? "draw" : v.span === "week" ? "day" : "week";
  const items = profitRows(drawn, unit).reverse().map(({ key, label, t }) => ({
    key, label, sales: t.sales, cost: round2(t.cost - t.refund),
    tick: unit === "draw" ? label.replace("Dear ", "").split(",")[0] ?? "" : unit === "day" ? new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }) : formatDrawDate(key, "short")
  }));
  return { items, unit };
}
const held = (rows: BundleOutcome[], now: number) => rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now);

export function LookButton({ look, onTurn }: { look: "light" | "dark"; onTurn: () => void }) {
  return <button type="button" className="bank-look" onClick={onTurn} aria-label={look === "dark" ? "Light look" : "Dark look"}>{look === "dark" ? <IconSun aria-hidden="true" /> : <IconMoon aria-hidden="true" />}</button>;
}

function Tile({ label, value, note, to, up }: { label: string; value: string; note: string; to: string; up?: number | null }) {
  return (
    <li><Link to={`${HOME}/${to}`}>
      <span>{label}</span><b>{value}</b>
      <small>{up ? <em data-up={up > 0 || undefined}>{up > 0 ? "▲" : "▼"} {Math.abs(up)}%</em> : null} {note}</small>
    </Link></li>
  );
}

function Settle({ label, done, whole, left, to }: { label: string; done: number; whole: number; left: string; to: string }) {
  const pc = share(done, whole);
  return (
    <li><Link to={`${HOME}/${to}`}>
      <p><b>{label}</b><strong>{left}</strong></p>
      <div aria-hidden="true"><i style={{ width: `${Math.min(100, pc)}%` }} /></div>
      <small>{whole ? `${pc}% of ${formatRupees(whole)} settled` : "Nothing to settle"}</small>
      <IconChevronRight aria-hidden="true" />
    </Link></li>
  );
}

export function OverviewDesk(p: DeskProps & { allSold: SoldLine[]; feed: FeedItem[]; loading: boolean; error: unknown; asks: ReactNode; foot: ReactNode }) {
  const { v, now, today, rows, inPeriod, ledger } = p;
  const drawn = held(inPeriod, now);
  const t = shopTotals(drawn);
  const was = shopTotals(before(rows, v.span, v.first, now));
  const coming = stillToCome(inPeriod.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) > now));
  const owed = creditTotals(ledger, now);
  const prizes = prizeLines(rows, p.allSold);
  const won = round2(prizes.reduce((s, x) => s + x.claim, 0));
  const got = round2(prizes.reduce((s, x) => s + x.claim - x.due, 0));
  const flow = streamOf(inPeriod, p.allSold, now);
  const { items, unit } = bars(drawn, v);
  const since = v.span === "all" ? "in 90 days" : `on the ${v.span} before`;
  return (
    <>
      <section className="bank bank--bar" aria-label="Dates"><PeriodBar v={v} today={today} /></section>
      <BlackCard name={p.shop} profit={t.profit} when={v.when} sold={t.sold} />
      <ul className="bank-tiles" aria-label="Key figures">
        <Tile label="Ticket sales" value={formatRupees(t.sales)} up={change(t.sales, was.sales)} note={change(t.sales, was.sales) === null || v.span === "all" ? plural(t.sold) : since} to={`sold${v.keep}`} />
        <Tile label="Share sold" value={`${share(t.sold, t.tickets)}%`} note={`${plural(t.unsold)} kept`} to={`analysis${v.keep}`} />
        <Tile label="Prize money" value={formatRupees(flow.prizes)} note="yours, in these dates" to={`prizes${v.keep}`} />
        <Tile label="Customers owe" value={formatRupees(owed.customers)} note="in all" to="dues" />
      </ul>
      {p.asks}
      <div className="bank-cols">
        <section className="bank" aria-labelledby="ov-bars">
          <h2 id="ov-bars">Sales and cost</h2>
          {items.length ? <SalesBars key={v.when} items={items} unit={unit} /> : <None>No draws held in these dates yet.</None>}
        </section>
        <section className="bank" aria-labelledby="ov-ring">
          <h2 id="ov-ring">Where your tickets went</h2>
          {t.tickets ? <TicketRing whole={t.tickets} parts={[{ label: "Sold", n: t.sold, c: 1 }, { label: "Returned", n: t.returned, c: 2 }, { label: "Kept", n: t.unsold, c: 3 }]} /> : <None>No draws held in these dates yet.</None>}
        </section>
      </div>
      <div className="bank-cols">
        <section className="bank" aria-labelledby="ov-stream" data-testid="sl-stream">
          <h2 id="ov-stream">How the money flows</h2>
          {flow.draws ? <StreamSteps s={flow} keep={v.keep} /> : <None>No draws held in these dates yet.</None>}
          <StreamCheck rows={rows} sold={p.allSold} batches={p.batches} now={now} />
        </section>
        <section className="bank" aria-labelledby="sl-statement" data-testid="sl-summary">
          <h2 id="sl-statement">Final calculation</h2>
          <Statement t={t} />
          {t.tickets ? <InHand s={flow} /> : null}
          <div className="bank-foot">
            {coming.tickets ? <p data-testid="sl-coming">{plural(coming.tickets)} worth {formatRupees(coming.cost)} {coming.tickets === 1 ? "is" : "are"} for a draw still to come, and join your profit after it.</p> : null}
            {p.loading ? <p>Checking results…</p> : p.error ? <p>Results could not be loaded. Winners will show when they can.</p> : null}
          </div>
        </section>
      </div>
      <section className="bank" aria-labelledby="sl-open-title">
        <h2 id="sl-open-title">Money to settle</h2>
        <ul className="bank-settle">
          <Settle label="Customers owe you" whole={owed.customersAll} done={round2(owed.customersAll - owed.customers)} left={formatRupees(owed.customers)} to="dues" />
          <Settle label="You owe agencies" whole={owed.agenciesAll} done={round2(owed.agenciesAll - owed.agencies)} left={formatRupees(owed.agencies)} to="dues?tab=agencies" />
          <Settle label="Prize money to collect" whole={won} done={got} left={formatRupees(round2(won - got))} to="prizes?p=all" />
        </ul>
      </section>
      <NextReturns rows={rows} now={now} />
      {p.feed.length ? <LedgerFeed key={p.feed[0]?.id} items={p.feed} now={now} onOpen={p.openBundle} /> : null}
      {p.foot}
    </>
  );
}

export function AnalysisDesk({ v, now, today, inPeriod, sold }: DeskProps) {
  const drawn = held(inPeriod, now);
  const ids = new Set(drawn.map((r) => r.bundle.id));
  const past = sold.filter((l) => ids.has(l.bundle.id));
  const notes = findings(drawn, past);
  const path = profitPath(drawn, datesIn(v.first, v.last < today ? v.last : today), (d) => formatDrawDate(d, "short"));
  const week = byWeekday(drawn);
  const busiest = Math.max(...week.map((d) => d.sold));
  const agencyList = agencyPrices(drawn);
  const kept = profitRows(drawn, v.span === "day" ? "draw" : v.span === "week" ? "day" : "week").reverse();
  return (
    <>
      <section className="bank" data-testid="desk-analysis">
        <DeskHead title="Analysis">What your own draws say. It counts what happened and never guesses a number.</DeskHead>
        <PeriodBar v={v} today={today} />
        {notes.length ? <ul className="bank-finds">{notes.map((f) => <li key={f.id} data-testid="finding"><h3>{f.title}</h3><p>{f.text}</p></li>)}</ul> : <None>Choose dates with draws already held.</None>}
      </section>
      {drawn.length ? (
        <div className="bank-cols">
          {path.length > 1 ? <section className="bank" aria-labelledby="an-profit"><h2 id="an-profit">Profit so far</h2><ProfitLine key={v.when} points={path} unit={v.span === "day" ? "draw" : "day"} /></section> : null}
          <section className="bank" aria-labelledby="an-slot">
            <h2 id="an-slot">Each draw time</h2>
            <p className="bank__small">Share of the tickets you bought that were sold.</p>
            <NamedBars label="Sold by draw time" of={100} items={bySlot(drawn).map((s) => ({ key: s.slot, label: s.label, value: `${share(s.t.sold, s.t.tickets)}%`, part: share(s.t.sold, s.t.tickets), sub: `${s.t.sold.toLocaleString("en-IN")} of ${plural(s.t.tickets)} · ${plusMinus(s.t.profit)}` }))} />
          </section>
          <section className="bank" aria-labelledby="an-week">
            <h2 id="an-week">Days of the week</h2>
            <p className="bank__small">Tickets sold on an average day.</p>
            <NamedBars label="Sold by day of the week" items={week.filter((d) => d.days).map((d) => ({ key: d.label, label: d.label, value: d.sold.toLocaleString("en-IN"), part: d.sold, strong: d.sold === busiest }))} />
          </section>
          <section className="bank" aria-labelledby="an-kept">
            <h2 id="an-kept">Lost on kept tickets</h2>
            <p className="bank__small">Paid for, not sold, not returned, and no prize.</p>
            <NamedBars label="Lost on kept tickets" items={kept.map((x) => ({ key: x.key, label: x.label, value: formatRupees(x.t.unsoldLoss), part: x.t.unsoldLoss }))} />
          </section>
          <section className="bank" aria-labelledby="an-who">
            <h2 id="an-who">Best customers</h2>
            <NamedBars label="Best customers" items={customers(past).filter((c) => !c.unknown).slice(0, 5).map((c) => ({ key: c.name, label: c.name, value: formatRupees(c.amount), part: c.amount, sub: `${plural(c.tickets)}${c.due > 0 ? ` · ${formatRupees(c.due)} on credit` : ""}` }))} />
            {past.some((l) => l.who) ? null : <None>Add names to sales on your Tickets page to see them here.</None>}
          </section>
          {agencyList.length ? (
            <section className="bank" aria-labelledby="an-agency">
              <h2 id="an-agency">Agency prices</h2>
              <ul className="bank-open">{agencyList.map((a) => <li key={a.name}><div><span>{a.name}<small>{plural(a.tickets)}</small></span><b>{formatRupees(a.price)} each</b></div></li>)}</ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
