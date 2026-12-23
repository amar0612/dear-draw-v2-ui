import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link, Navigate, useParams } from "react-router";
import { useApiRuntime } from "../../api/context";
import { IconHistory, IconHome } from "../../components/icons";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { datesIn, formatRupees, round2 } from "../../ledger/domain";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { addDays, drawInstant, istDate } from "../draws";
import { premiumStore, usePremium } from "../store";
import { BlackCard } from "../../seller/BlackCard";
import { plural, prizeLines, soldLines } from "../../seller/book";
import { BoughtDesk, DuesDesk, EditsDesk, ExportDesk, NextReturns, PrizesDesk, ProfitDesk, SoldDesk, type DeskProps } from "../../seller/desks/desks";
import { PeriodBar, Statement } from "../../seller/desks/parts";
import { useView } from "../../seller/desks/view";
import { BundleSheet, SaleSheet } from "../../seller/desks/sheets";
import { balances, bundleOutcome, drawIdOfBundle, profitPath, shopTotals } from "../../seller/domain";
import { drawOf } from "../../seller/edits";
import { ledgerFeed, stillToCome } from "../../seller/feed";
import { LedgerFeed } from "../../seller/LedgerFeed";
import { ProfitLine } from "../../seller/ProfitLine";
import { salePrices } from "../../seller/sales";
import { DEMO_DAYS, demoMonth, SHOP_SAMPLE_PREFIX } from "../../seller/sample";
import { useSettleDraws } from "../../seller/settle";
import { shopLedgerStore, useShopLedger } from "../../seller/store";
import { useShopResults } from "../../seller/useShopResults";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

const line = (d: string) => () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const HOME = "/premium/shop-ledger";
const DESKS: Record<string, { label: string; Icon: ComponentType; Desk: ComponentType<DeskProps> }> = {
  bought: { label: "Bought", Icon: line("M4 8h16l-1.2 12H5.2zM8 8a4 4 0 0 1 8 0M12 11v5m-2.2-2 2.2 2.2 2.2-2.2"), Desk: BoughtDesk },
  sold: { label: "Sold", Icon: line("M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2m0 2v2m0 2v2"), Desk: SoldDesk },
  prizes: { label: "Prizes", Icon: line("M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8M10 18h4"), Desk: PrizesDesk },
  profit: { label: "Profit", Icon: line("M4 4v16h16M7 15l4-4 3 2 5-7M15.500 6H19v3.500"), Desk: ProfitDesk },
  dues: { label: "Dues", Icon: line("M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.500 20a5.500 5.500 0 0 1 11 0M16 8h5m0 0-2-2m2 2-2 2M21 14h-5m0 0 2-2m-2 2 2 2"), Desk: DuesDesk },
  export: { label: "Export", Icon: line("M12 4v11m-4-4 4 4 4-4M5 17v3h14v-3"), Desk: ExportDesk },
  edits: { label: "Edits", Icon: () => <IconHistory strokeWidth={1.5} />, Desk: EditsDesk }
};

/** The shop's book: an overview and a desk for each part of the trade. It is written by the Tickets page; here it is read and corrected. */
export function ShopLedgerPage() {
  const { desk } = useParams();
  const now = useNow(60_000).getTime();
  const today = istDate(now);
  const { api, mode } = useApiRuntime();
  const ledger = useShopLedger();
  const { bundles, credit, history, sellerPrizes } = ledger;
  const { seller } = usePremium();
  const { results, loading, error } = useShopResults(bundles);
  const v = useView(today);
  const [open, setOpen] = useState<string | null>(null);
  const [sale, setSale] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // The Tickets page writes the book: stock as it is added, and what was left at draw time.
  useSettleDraws(now);
  useEffect(() => void shopLedgerStore().purge(today), [today]);

  const rows = useMemo(() => {
    const prices = salePrices(seller.batches, bundles);
    return bundles.map((b) => bundleOutcome(b, results.get(drawIdOfBundle(b)), prices.get(b.id), sellerPrizes));
  }, [bundles, results, seller.batches, sellerPrizes]);
  const allSold = useMemo(() => soldLines(bundles, seller.batches, credit, now), [bundles, seller.batches, credit, now]);
  const feed = useMemo(() => ledgerFeed(rows, bundles, seller.batches, credit, now, 20, history), [rows, bundles, seller.batches, credit, now, history]);
  const within = (x: { date: string }) => x.date >= v.first && x.date <= v.last;
  const inPeriod = rows.filter((r) => within(r.bundle));
  const sold = allSold.filter(within);

  const at = desk ? DESKS[desk] : undefined;
  if (desk && !at) return <Navigate to={HOME} replace />;
  const openRow = rows.find((r) => r.bundle.id === open);
  const openSale = allSold.find((l) => l.key === sale);
  const props: DeskProps = { v, now, today, ledger, batches: seller.batches, rows, inPeriod, sold, shop: seller.name || "Your shop", openBundle: setOpen, openSale: setSale };

  const setSampleStock = (batches: typeof seller.batches) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [...s.seller.batches.filter((b) => !b.id.startsWith(SHOP_SAMPLE_PREFIX)), ...batches] } }));
  async function loadSample() {
    setNote("Loading the demo month…");
    try {
      const { data } = await api.listResults({ from: addDays(today, -DEMO_DAYS), to: today, limit: 100 });
      const demo = demoMonth(data, now);
      // The book first: tickets without a line in it would be written in again.
      shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, demo);
      setSampleStock(demo.batches);
      setNote("A made-up month is filled in, with sales, returns, winners, credit and corrections. Every name says it is a sample.");
    } catch {
      setNote("Could not load the demo results.");
    }
  }
  function clearSample() {
    shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, { bundles: [], credit: [], history: [], sellerPrizes: {} });
    setSampleStock([]);
    setNote("The demo month is gone. Your own tickets are still here.");
  }

  const drawn = inPeriod.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) <= now);
  const t = shopTotals(drawn);
  const coming = stillToCome(inPeriod.filter((r) => drawInstant(r.bundle.date, r.bundle.slot) > now));
  const path = profitPath(drawn, datesIn(v.first, v.last < today ? v.last : today), (d) => formatDrawDate(d, "short"));
  const hasSample = bundles.some((b) => b.id.startsWith(SHOP_SAMPLE_PREFIX));
  const noPrice = bundles.filter((b) => !b.buyPrice);
  const dues = balances(credit, bundles);
  const owed = (kind: string) => round2(dues.reduce((s, p) => s + (p.kind === kind ? Math.max(0, p.balance) : 0), 0));
  const prizeDue = round2(prizeLines(rows, allSold, sellerPrizes).reduce((s, p) => s + (p.collected ? 0 : p.total), 0));
  const empty = !bundles.length && !credit.length;

  return (
    <div className="premium-page sl">
      <DashboardTabs side="seller" />
      <nav className="bank-desks" aria-label="Ledger desks">
        <Link to={`${HOME}${v.keep}`} aria-current={at ? undefined : "page"}><IconHome strokeWidth={1.5} aria-hidden="true" />Overview</Link>
        {Object.entries(DESKS).map(([id, { label, Icon }]) => <Link key={id} to={`${HOME}/${id}${v.keep}`} aria-current={desk === id ? "page" : undefined}><Icon />{label}</Link>)}
      </nav>

      {at ? <at.Desk key={desk} {...props} /> : (
        <>
          <BlackCard name={props.shop} profit={t.profit} when={v.when} sold={t.sold} />
          {feed.length ? <LedgerFeed key={feed[0]?.id} items={feed} now={now} onOpen={setOpen} /> : null}
          {note ? <p className="bank-warn" role="status">{note}</p> : null}
          {empty ? (
            <section className="bank bank-steps" aria-labelledby="sl-start">
              <h2 id="sl-start">Your ledger writes itself</h2>
              <ol>
                {[["Add tickets on your desk", "Say which agency they came from, the price, and cash or credit."], ["Sell and return on Tickets", "Mark numbers sold, with a name if you like, and those you gave back."], ["Read it here", "Profit, prizes and dues are worked out for you. You can correct a line, and the old version is kept."]].map(([a, b], i) => (
                  <li key={a}><span className="bank-ring" aria-hidden="true">{i + 1}</span><div><h3>{a}</h3><p>{b}</p></div></li>
                ))}
              </ol>
              <Link className="btn btn--primary" to="/premium/tickets?do=add">Add tickets</Link>
              {mode === "mock" ? <button type="button" className="btn" onClick={() => void loadSample()} data-testid="sl-sample">Show me a filled-in ledger</button> : null}
            </section>
          ) : (
            <>
              {rows.filter((r) => r.firstToConfirm).map((r) => <button key={r.bundle.id} type="button" className="bank-ask" onClick={() => setOpen(r.bundle.id)} data-testid="sl-confirm">Did you have {r.firstToConfirm?.series} {r.firstToConfirm?.number}, the 1st prize of {drawOf(r.bundle)}? <b>Answer</b></button>)}
              {noPrice.length ? <button type="button" className="bank-ask" onClick={() => setOpen(noPrice[0]?.id ?? null)} data-testid="sl-price">{noPrice.length} {noPrice.length === 1 ? "bundle has" : "bundles have"} no buying price yet, so your profit looks too high. <b>Add the price</b></button> : null}
              <section className="bank" aria-labelledby="sl-statement" data-testid="sl-summary">
                <PeriodBar v={v} today={today} />
                {drawn.length && path.length > 1 ? <ProfitLine key={v.when} points={path} unit={v.span === "day" ? "draw" : "day"} /> : null}
                <h2 id="sl-statement">Statement</h2>
                <Statement t={t} />
                {t.tickets ? (
                  <div className="bank-split">
                    <div aria-hidden="true">{[t.sold, t.returned, t.unsold].map((n, i) => (n ? <i key={i} data-part={i} style={{ flexGrow: n }} /> : null))}</div>
                    <ul>{([[t.sold, "sold"], [t.returned, "returned"], [t.unsold, "not returned"]] as const).map(([n, x], i) => <li key={x} data-part={i}><b>{n.toLocaleString("en-IN")}</b> {x}</li>)}</ul>
                  </div>
                ) : null}
                <div className="bank-foot">
                  {coming.tickets ? <p data-testid="sl-coming">{plural(coming.tickets)} worth {formatRupees(coming.cost)} {coming.tickets === 1 ? "is" : "are"} for a draw still to come, and join your profit after it.</p> : null}
                  {loading ? <p>Checking results…</p> : error ? <p>Results could not be loaded. Winners will show when they can.</p> : null}
                </div>
              </section>
              <section className="bank" aria-labelledby="sl-open-title">
                <h2 id="sl-open-title">Still open</h2>
                <ul className="bank-open">
                  {([["Customers owe you", owed("customer"), "dues"], ["You owe agencies", owed("supplier"), "dues?tab=agencies"], ["Prize money to collect", prizeDue, "prizes?p=all"]] as const).map(([label, n, to]) => <li key={label}><Link to={`${HOME}/${to}`}><span>{label}</span><b>{formatRupees(n)}</b></Link></li>)}
                </ul>
              </section>
              <NextReturns rows={rows} now={now} />
              {mode === "mock" ? (
                <div className="bank-do__more">
                  <button type="button" onClick={() => void loadSample()} data-testid="sl-sample">{hasSample ? "Reload demo month" : "Try a demo month"}</button>
                  {hasSample ? <button type="button" onClick={clearSample} data-testid="sl-sample-clear">Remove demo month</button> : null}
                </div>
              ) : null}
            </>
          )}
        </>
      )}

      <p className="sl-keep">Kept on this phone only. Tickets are deleted 90 days after their draw. Edit history stays.</p>
      <DemoNotice />
      {openRow ? <BundleSheet r={openRow} now={now} ledger={ledger} onClose={() => setOpen(null)} /> : null}
      {openSale ? <SaleSheet key={openSale.key} l={openSale} ledger={ledger} onClose={() => setSale(null)} /> : null}
    </div>
  );
}
