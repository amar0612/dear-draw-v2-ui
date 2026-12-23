import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { IconLock } from "../../components/icons";
import { formatDrawDate, isCalendarDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { formatRupees, round2 } from "../../ledger/domain";
import { prizeKey, prizeLines, type PrizeLine } from "../../seller/book";
import { Guard } from "../../seller/desks/Guard";
import { DayGazette, PrizeChart, PrizeMonth, WinCard } from "../../seller/desks/PrizeDay";
import { useGuard } from "../../seller/desks/view";
import { askText, monthOf } from "../../seller/edits";
import type { BundleOutcome } from "../../seller/domain";
import { TodayStream } from "../../seller/MoneyStream";
import { useBook } from "../../seller/useBook";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { addDays, drawInstant, istDate } from "../draws";
import "../desk/paper.css";
import "../desk/prizes.css";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

const PAGE = 20;
/** Tickets are kept in the ledger this long, so there is nothing of the shop's to show before it. */
const DAYS_KEPT = 90;
type Show = "day" | "due" | "in";

function FirstAsk({ r }: { r: BundleOutcome }) {
  const guard = useGuard();
  const say = (held: boolean, unsold = false, returned = false) => guard({ kind: "first", bundle: r.bundle.id, first: { held, unsold, ...(returned ? { returned } : {}) } });
  return (
    <section className="paper wins__ask" data-testid="wins-ask">
      <h2>{askText(r)}</h2>
      <p>Look at the series on the ticket itself, then answer.</p>
      <div>
        <button type="button" className="btn btn--primary" onClick={() => say(true)}>Yes, sold it</button>
        <button type="button" className="btn" onClick={() => say(true, true)}>Yes, kept it</button>
        <button type="button" className="btn" onClick={() => say(true, false, true)}>Yes, returned it</button>
        <button type="button" className="btn" onClick={() => say(false)}>No</button>
      </div>
    </section>
  );
}

function GotAll({ xs }: { xs: PrizeLine[] }) {
  const guard = useGuard();
  if (xs.length < 2) return null;
  return <button type="button" className="btn btn--primary wins__all" onClick={() => guard({ kind: "collect", yes: true, items: xs.map((p) => ({ bundle: p.bundle.id, key: prizeKey(p) })) })}>I got all of it, {formatRupees(round2(xs.reduce((s, p) => s + p.due, 0)))}</button>;
}

/** Every day's winning numbers, what the shop's own tickets won, and what the agency still has to pay. */
export function PrizesPage() {
  const now = useNow(60_000).getTime();
  const today = istDate(now);
  const { rows, sold, loading, error } = useBook(now);
  const [params, setParams] = useSearchParams();
  const [more, setMore] = useState(1);
  const first = addDays(today, -DAYS_KEPT);
  const latest = drawInstant(today, "1pm") <= now ? today : addDays(today, -1);
  const wanted = params.get("day") ?? "";
  const day = isCalendarDate(wanted) && wanted <= today && wanted >= first ? wanted : latest;
  const asked = params.get("show");
  const show: Show = asked === "due" || asked === "in" ? asked : "day";
  const go = (next: { day?: string; show?: Show }) => { setMore(1); setParams({ day: next.day ?? day, ...((next.show ?? show) === "day" ? {} : { show: next.show ?? show }) }, { replace: true, preventScrollReset: true }); };

  const all = prizeLines(rows, sold).filter((p) => p.part !== "returned");
  const due = all.filter((p) => p.due > 0);
  const got = all.filter((p) => !p.due);
  const sum = (f: (p: PrizeLine) => number) => formatRupees(round2(all.reduce((s, p) => s + f(p), 0)));
  const mine = all.filter((p) => p.bundle.date === day);
  const list = show === "day" ? mine : show === "due" ? due : got;
  const locked = monthOf(day) < monthOf(today);
  const asks = rows.filter((r) => r.firstToConfirm);

  return (
    <Guard>
      <div className="premium-page desk wins">
        <DashboardTabs side="seller" />
        <section className="wins__top" aria-labelledby="wins-title">
          <svg viewBox="0 0 220 110" aria-hidden="true">
            {[20, 48, 76, 104, 132, 160].map((a) => <path key={a} d="M110 96V-14" stroke="#ffe3a1" strokeWidth="9" opacity="0.13" transform={`rotate(${a - 90} 110 96)`} />)}
            <path d="M82 22h56v26a28 28 0 0 1-56 0z" fill="#e2b04a" /><path d="M82 22h18v44a28 28 0 0 1-18-18z" fill="#ffd97c" />
            <path d="M82 30H66c0 16 6 24 19 25M138 30h16c0 16-6 24-19 25" fill="none" stroke="#e2b04a" strokeWidth="6" />
            <path d="M105 74h10v14h-10z" fill="#c08d2c" /><path d="M88 88h44v10H88z" fill="#ffd97c" /><path d="M76 18h68v7H76z" fill="#ffe9b0" />
            <path d="m110 33 4 8 9 1.300-6.500 6.300 1.500 9-8-4.300-8 4.300 1.500-9-6.500-6.300 9-1.300z" fill="#7a1f2b" />
          </svg>
          <h1 id="wins-title">Your prizes</h1>
          <dl>
            <div><dt>To collect</dt><dd data-testid="wins-due">{sum((p) => p.due)}</dd></div>
            <div><dt>Collected</dt><dd data-testid="wins-in">{sum((p) => p.claim - p.due)}</dd></div>
          </dl>
        </section>

        {asks.map((r) => <FirstAsk key={r.bundle.id} r={r} />)}

        <div className="wins__tabs" role="group" aria-label="Which prizes">
          {([["day", "By day", null], ["due", "To collect", due.length], ["in", "Collected", got.length]] as const).map(([id, label, n]) => <button key={id} type="button" aria-pressed={show === id} onClick={() => go({ show: id })}>{label}{n === null ? null : <span> {n}</span>}</button>)}
        </div>
        {show === "day" ? <PrizeMonth day={day} today={today} first={first} prizes={all} onPick={(d) => go({ day: d })} /> : null}
        {show === "day" ? <h2 className="wins__day">{formatDrawDate(day)}</h2> : null}
        {show !== "day" ? null : locked ? <p className="wins__lock"><IconLock aria-hidden="true" /><span>This month is locked in your ledger. A change goes to the admin.</span></p> : null}
        {error ? <p className="field__error">Results could not be loaded. Trying again.</p> : null}
        {list.length ? (
          <ul className="wins__list">{list.slice(0, more * PAGE).map((p) => <WinCard key={p.key} p={p} />)}</ul>
        ) : <p className="wins__none">{loading ? "Checking results…" : show === "in" ? "Prize money you collect is listed here." : show === "due" ? "No prize money waiting. Winning tickets show here by themselves after a draw." : rows.some((r) => r.bundle.date === day) ? "None of your numbers have won on this day." : "You had no tickets on this day."}</p>}
        {show === "day" ? <GotAll xs={mine.filter((p) => p.due > 0)} /> : null}
        {list.length > more * PAGE ? <button type="button" className="btn wins__more" onClick={() => setMore(more + 1)}>Show {Math.min(PAGE, list.length - more * PAGE)} more</button> : null}
        {show === "day" ? <><h2 className="wins__day">All winning numbers</h2><DayGazette key={day} day={day} now={now} prizes={mine} /></> : null}
        <TodayStream at="prizes" rows={rows} sold={sold} now={now} />
        <PrizeChart />
        <p className="card__meta wins__foot">Matched by digits. Always check the ticket with the official result. All of this goes into your <Link to="/premium/shop-ledger/prizes">ledger</Link>, and a month can be changed here until its last day.</p>
        <DemoNotice />
      </div>
    </Guard>
  );
}
