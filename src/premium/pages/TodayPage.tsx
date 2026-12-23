import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { IconLock } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { formatRupees, round2 } from "../../ledger/domain";
import { customers, plural, plusMinus, prizeLines } from "../../seller/book";
import { ledgerTwin, pad5, shopTotals, soldOf } from "../../seller/domain";
import { drawOf, rangeOf } from "../../seller/edits";
import { NameIt, PurchaseForm, SaleForm } from "../../seller/desks/forms";
import { Guard } from "../../seller/desks/Guard";
import { NumberMarks } from "../../seller/desks/NumberMarks";
import { saleOf, useGuard, type SaleOf, type Show } from "../../seller/desks/view";
import { shopLedgerStore } from "../../seller/store";
import { TodayStream } from "../../seller/MoneyStream";
import { useBook } from "../../seller/useBook";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { Sheet } from "../components/Sheet";
import { drawInstant, istDate, SLOTS, untilDraw } from "../draws";
import { RibbonFeed } from "../desk/RibbonFeed";
import { markDrawSeen } from "../desk/drawSeen";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import "../desk/paper.css";
import "../desk/today.css";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };
const SHOWS: [Show, string][] = [["all", "All"], ["sold", "Sold"], ["returned", "Returned"], ["kept", "Not returned"], ["won", "Winners"]];
function WinnerName({ bundle, num, who }: { bundle: string; num: string; who?: string | undefined }) {
  const guard = useGuard();
  return <NameIt who={who} onSave={(name, done) => guard({ kind: "winner", bundle, num, who: name }, done)} />;
}
type Open = { kind: "sale"; sale: SaleOf } | { kind: "purchase"; bundle: string } | null;

/** Today's draws, open for corrections until midnight. After that the day is only in the ledger. */
export function TodayPage() {
  const now = useNow(30_000).getTime();
  const today = istDate(now);
  const { ledger, rows, sold, seller, loading, error } = useBook(now);
  const [params, setParams] = useSearchParams();
  const [show, setShow] = useState<Show>("all");
  const [open, setOpen] = useState<Open>(null);

  const mine = rows.filter((r) => r.bundle.date === today);
  const done = SLOTS.filter((s) => drawInstant(today, s) <= now);
  const asked = SLOTS.find((s) => s === params.get("draw"));
  const slot = asked ?? done.filter((s) => mine.some((r) => r.bundle.slot === s)).at(-1) ?? done.at(-1) ?? "1pm";
  const at = drawInstant(today, slot);
  const over = at <= now;
  const here = mine.filter((r) => r.bundle.slot === slot).sort((a, b) => a.bundle.from - b.bundle.from);
  const lastSeen = done.filter((s) => mine.some((r) => r.bundle.slot === s)).at(-1);
  useEffect(() => { if (lastSeen) markDrawSeen(`${today}|${lastSeen}`); }, [today, lastSeen]);

  const t = shopTotals(here);
  const lines = sold.filter((l) => l.date === today && l.slot === slot);
  const wins = prizeLines(here, lines);
  const buyers = customers(lines);
  const waiting = here.some((r) => r.status === "waiting");
  const left = Date.parse(`${today}T23:59:00+05:30`) - now;
  const coming = rows.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) > now).sort((a, b) => drawInstant(a.bundle.date, a.bundle.slot) - drawInstant(b.bundle.date, b.bundle.slot));
  const buying = open?.kind === "purchase" ? rows.find((r) => r.bundle.id === open.bundle)?.bundle : undefined;
  const buyer = (id: string, nums: number[]) => {
    // Read afresh: these numbers may have been marked sold a moment ago.
    const r = { bundle: shopLedgerStore().get().bundles.find((x) => x.id === id) };
    if (!r.bundle) return;
    const b = r.bundle;
    const line = lines.find((l) => l.bundle.id === id && l.nums.includes(nums[0] ?? -1));
    setOpen({ kind: "sale", sale: { bundle: b, nums, tickets: nums.reduce((s, n) => s + soldOf(b, pad5(n)), 0), price: line?.price ?? b.sellPrice, due: line?.due ?? 0, ...(line?.who ? { who: line.who } : {}) } });
  };
  const canName = new Set(here.filter((r) => seller.batches.some((x) => ledgerTwin(x, ledger.bundles)?.id === r.bundle.id)).map((r) => r.bundle.id));

  return (
    <Guard>
      <div className="premium-page desk day" data-tone={TONE[slot]}>
        <DashboardTabs side="seller" />
        <header className="day__top">
          <p>{formatDrawDate(today)}</p>
          <h1>Today's summary</h1>
          <p className="day__lock"><IconLock aria-hidden="true" />{left > 0 ? `Locks at 11:59 pm, ${untilDraw(left)}` : "Locking now."}</p>
        </header>

        <RibbonFeed today={today} now={now} rows={rows} ledger={ledger} batches={seller.batches} />

        <div className="day__draws" role="group" aria-label="Draw">
          {SLOTS.map((s) => {
            const n = shopTotals(mine.filter((r) => r.bundle.slot === s)).tickets;
            const up = drawInstant(today, s) <= now;
            return <button key={s} type="button" data-tone={TONE[s]} aria-pressed={s === slot} onClick={() => { setShow("all"); setParams({ draw: s }, { replace: true, preventScrollReset: true }); }}><b>{SLOT_LABEL[s].replace("Dear ", "")}</b><small>{!up ? untilDraw(drawInstant(today, s) - now) : n ? plural(n) : "No tickets"}</small></button>;
          })}
        </div>

        {!over ? (
          <section className="paper day__wait">
            <h2>{SLOT_LABEL[slot]} opens here after the draw</h2>
            <p>{here.length ? `Until then, sell and return your ${plural(t.tickets)} on your Tickets page.` : "You have no tickets for this draw."}</p>
            <Link className="btn btn--primary" to={here.length ? "/premium/tickets" : "/premium/seller?do=add"}>{here.length ? "Open Tickets" : "Add tickets"}</Link>
          </section>
        ) : !here.length ? (
          <section className="paper day__wait">
            <h2>No tickets for {SLOT_LABEL[slot]} today</h2>
            <p>This page is empty at the start of each day. Earlier days are in your ledger.</p>
            <Link className="btn" to="/premium/shop-ledger">Open ledger</Link>
          </section>
        ) : (
          <>
            <section className="paper day__sum" aria-label="Summary">
              <dl className="day__figs">
                <div data-state="sold"><dt>Sold</dt><dd data-testid="day-sold">{t.sold.toLocaleString("en-IN")}</dd></div>
                <div data-state="returned"><dt>Returned</dt><dd data-testid="day-returned">{t.returned.toLocaleString("en-IN")}</dd></div>
                <div data-state="kept"><dt>Not returned</dt><dd data-testid="day-kept">{t.unsold.toLocaleString("en-IN")}</dd></div>
              </dl>
              <dl className="day__money">
                <div><dt>Ticket sales</dt><dd>{formatRupees(t.sales)}</dd></div>
                <div><dt>Of that, on credit</dt><dd>{formatRupees(round2(buyers.reduce((s, c) => s + c.due, 0)))}</dd></div>
                <div><dt>Refund for returns</dt><dd>{formatRupees(t.refund)}</dd></div>
                <div><dt>{t.profit < 0 ? "Loss" : "Profit"}{waiting ? " before prizes" : ""}</dt><dd data-testid="day-profit">{plusMinus(t.profit)}</dd></div>
              </dl>
              {waiting ? <p>{loading ? "Checking the result…" : error ? "The result could not be loaded. Trying again." : "The result is not out yet. Winners show here by themselves."}</p> : null}
            </section>

            <section className="paper" aria-labelledby="day-wins">
              <h2 id="day-wins">Winning tickets</h2>
              {wins.length ? (
                <ul className="day__wins">{wins.map((w) => <li key={w.key} data-testid="day-win"><b>{w.number}</b><span><strong>{w.tierLabel}, {plural(w.tickets)}</strong>{w.part === "sold" ? `${w.sale?.who ?? "Unknown customer"} won ${formatRupees(w.buyerPrize)}` : w.part === "kept" ? "You kept it, so the prize is yours" : "Returned, so no prize for you"}</span><em>{w.part === "returned" ? "–" : `+${formatRupees(w.total)}`}</em>{w.part === "sold" && !w.sale?.credit ? <WinnerName bundle={w.bundle.id} num={w.number} who={w.sale?.who} /> : null}</li>)}</ul>
              ) : <p>{waiting ? "Waiting for the result." : "None of your numbers won in this draw."}</p>}
              {wins.length ? <Link className="btn" to={`/premium/prizes?day=${today}`}>Collect on Prizes</Link> : null}
            </section>

            <section className="paper" aria-labelledby="day-nums">
              <h2 id="day-nums">Your tickets</h2>
              <div className="day__show" role="group" aria-label="Show">{SHOWS.map(([id, label]) => <button key={id} type="button" className="chip" aria-pressed={show === id} onClick={() => setShow(id)}>{label}</button>)}</div>
              {here.map((r) => (
                <div key={r.bundle.id} className="day__bundle" data-testid="day-bundle">
                  <h3>{r.bundle.series} {rangeOf(r.bundle)}<small>{r.bundle.perNumber} of each, from {r.bundle.supplier}</small></h3>
                  <NumberMarks key={show} r={r} show={show} {...(canName.has(r.bundle.id) ? { onBuyer: (nums: number[]) => buyer(r.bundle.id, nums), buyerOf: (n: number) => { const l = lines.find((x) => x.bundle.id === r.bundle.id && x.nums.includes(n)); return l && { ...(l.who ? { who: l.who } : {}), credit: !!l.credit }; } } : {})} />
                  <button type="button" className="sl-link" onClick={() => setOpen({ kind: "purchase", bundle: r.bundle.id })}>{r.bundle.buyPrice ? `Bought at ${formatRupees(r.bundle.buyPrice)}` : "Add the buying price"}, sold at {formatRupees(r.bundle.sellPrice)}. Change</button>
                </div>
              ))}
              {show !== "all" && !(show === "won" ? wins.length : show === "sold" ? t.sold : show === "returned" ? t.returned : t.unsold) ? <p>None in this draw.</p> : null}
            </section>

            <section className="paper" aria-labelledby="day-who">
              <h2 id="day-who">Who bought</h2>
              {buyers.length ? (
                <ul className="day__buyers">{buyers.flatMap((c) => c.lines.map((l) => <li key={l.key}><button type="button" disabled={!l.batchId} onClick={() => setOpen({ kind: "sale", sale: saleOf(l) })} data-testid="day-buyer"><span><strong>{c.name}</strong>{l.series} {l.text}</span><span><b>{formatRupees(l.amount)}</b>{l.due > 0 ? <em>{formatRupees(l.due)} on credit</em> : l.who || !l.batchId ? "Paid" : <u>Add name</u>}</span></button></li>))}</ul>
              ) : <p>Nothing was sold for this draw.</p>}
            </section>
          </>
        )}

        {coming.length ? (
          <details className="day__next">
            <summary>Tickets bought for draws to come ({coming.length})</summary>
            <ul>{coming.map(({ bundle: b }) => <li key={b.id}><span><strong>{b.series} {rangeOf(b)}</strong>{drawOf(b)}, {b.supplier}</span><button type="button" className="btn" onClick={() => setOpen({ kind: "purchase", bundle: b.id })}>{b.buyPrice ? `${formatRupees(b.buyPrice)} each` : "Add price"}</button></li>)}</ul>
          </details>
        ) : null}
        <TodayStream at="today" rows={rows} sold={sold} now={now} />
        <p className="card__meta day__foot">At midnight this page empties for the next day, and today is locked in {seller.name ? `the ledger of ${seller.name}` : "your ledger"}. After that only the admin can change it.</p>
        <DemoNotice />

        {open?.kind === "sale" ? <Sheet plain title={`${open.sale.bundle.series} ${open.sale.nums.length === 1 ? pad5(open.sale.nums[0] ?? 0) : `${open.sale.nums.length} numbers`}`} eyebrow="Customer and price" onClose={() => setOpen(null)} testId="sale-sheet"><SaleForm s={open.sale} onDone={() => setOpen(null)} /></Sheet> : null}
        {buying ? <Sheet plain title={`${buying.series} ${rangeOf(buying)}`} eyebrow={drawOf(buying)} onClose={() => setOpen(null)} testId="purchase-sheet"><PurchaseForm b={buying} onDone={() => setOpen(null)} /></Sheet> : null}
      </div>
    </Guard>
  );
}
