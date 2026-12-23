import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Link, Navigate, useParams } from "react-router";
import { useApiRuntime } from "../../api/context";
import { MockBanner } from "../../components/layout/MockBanner";
import { IconChart, IconExport, IconGauge, IconHistory, IconTrophy } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { addDays, istDate } from "../draws";
import { premiumStore } from "../store";
import { BoughtDesk, DuesDesk, EditsDesk, ExportDesk, PrizesDesk, ProfitDesk, SoldDesk, type DeskProps } from "../../seller/desks/desks";
import { askText } from "../../seller/edits";
import { Guard } from "../../seller/desks/Guard";
import { useLook } from "../../seller/desks/look";
import { AnalysisDesk, LookButton, OverviewDesk } from "../../seller/desks/overview";
import { useView } from "../../seller/desks/view";
import { useBook } from "../../seller/useBook";
import { BundleSheet, SaleSheet } from "../../seller/desks/sheets";
import { ledgerFeed } from "../../seller/feed";
import { DEMO_DAYS, demoMonth, SHOP_SAMPLE_PREFIX } from "../../seller/sample";
import { shopLedgerStore } from "../../seller/store";
import "../../seller/shop-ledger.css";
import "../../seller/bank.css";

const line = (d: string) => () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const HOME = "/premium/shop-ledger";
/** `tool` desks are in the header on a phone, so the row on the page holds only the books. Analysis opens from the overview. */
const DESKS: Record<string, { label: string; tool?: boolean; Icon: ComponentType; Desk: ComponentType<DeskProps> }> = {
  analysis: { label: "Analysis", tool: true, Icon: () => <IconChart strokeWidth={1.5} />, Desk: AnalysisDesk },
  bought: { label: "Bought", Icon: line("M4 8h16l-1.2 12H5.2zM8 8a4 4 0 0 1 8 0M12 11v5m-2.2-2 2.2 2.2 2.2-2.2"), Desk: BoughtDesk },
  sold: { label: "Sold", Icon: line("M3 7h18v3.5a1.5 1.5 0 0 0 0 3V17H3v-3.5a1.5 1.5 0 0 0 0-3zM14 7v2m0 2v2m0 2v2"), Desk: SoldDesk },
  prizes: { label: "Prizes", Icon: () => <IconTrophy strokeWidth={1.5} />, Desk: PrizesDesk },
  profit: { label: "Profit", Icon: line("M4 4v16h16M7 15l4-4 3 2 5-7M15.500 6H19v3.500"), Desk: ProfitDesk },
  dues: { label: "Dues", Icon: line("M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3.500 20a5.500 5.500 0 0 1 11 0M16 8h5m0 0-2-2m2 2-2 2M21 14h-5m0 0 2-2m-2 2 2 2"), Desk: DuesDesk },
  export: { label: "Export", tool: true, Icon: () => <IconExport strokeWidth={1.5} />, Desk: ExportDesk },
  edits: { label: "Edits", tool: true, Icon: () => <IconHistory strokeWidth={1.5} />, Desk: EditsDesk }
};

/** The shop's book: an overview and a desk for each part of the trade. The last stop: it is written by the seller desk, Tickets, Today, Prizes and Credit, and here it is only read. A locked day is changed by asking the admin. */
export function ShopLedgerPage() {
  const { desk } = useParams();
  const now = useNow(60_000).getTime();
  const today = istDate(now);
  const { api, mode } = useApiRuntime();
  const { ledger, seller, rows, sold: allSold, loading, error } = useBook(now);
  const { bundles, credit, history } = ledger;
  const [look, turn] = useLook();
  const v = useView(today);
  const [open, setOpen] = useState<string | null>(null);
  const [sale, setSale] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => void shopLedgerStore().purge(today), [today]);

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
    shopLedgerStore().replaceSample(SHOP_SAMPLE_PREFIX, { bundles: [], credit: [], history: [], requests: [] });
    setSampleStock([]);
    setNote("The demo month is gone. Your own tickets are still here.");
  }

  const hasSample = bundles.some((b) => b.id.startsWith(SHOP_SAMPLE_PREFIX));
  const noPrice = bundles.filter((b) => !b.buyPrice);
  const openPrice = noPrice.some((b) => b.date >= today);
  const priceText = `${noPrice.length} ${noPrice.length === 1 ? "bundle has" : "bundles have"} no buying price yet, so your profit looks too high.`;
  const empty = !bundles.length && !credit.length;

  const said = note ? <p className="bank-warn" role="status">{note}</p> : null;

  return (
    <Guard>
      <div className="premium-page sl">
        <div className="bank-nav">
        <DashboardTabs side="seller" />
        <nav className="bank-desks" aria-label="Ledger desks">
          <Link data-tool to={`${HOME}${v.keep}`} aria-current={at ? undefined : "page"}><IconGauge strokeWidth={1.5} aria-hidden="true" />Overview</Link>
          {Object.entries(DESKS).filter(([id]) => id !== "analysis").map(([id, { label, tool, Icon }]) => <Link key={id} data-tool={tool} to={`${HOME}/${id}${v.keep}`} aria-current={desk === id ? "page" : undefined}><Icon />{label}</Link>)}
        </nav>
        </div>
        <MockBanner />

        {at ? <at.Desk key={desk} {...props} /> : (
          <>
            <header className="bank-top">
              <div><h1>Shop ledger</h1><p>The final record of your shop.</p></div>
              <LookButton look={look} onTurn={turn} />
            </header>
            {empty ? (
              <section className="bank bank-steps" aria-labelledby="sl-start">
                <h2 id="sl-start">Your ledger writes itself</h2>
                {said}
                <ol>
                  {[["Add tickets at your desk", "Photograph the receipt. The total is checked against the paper there."], ["Sell and return on Tickets", "Mark numbers sold, with a name if you like, and those you gave back."], ["Check the day, then collect", "After each draw, look over today's summary. Prizes and Credit keep what is still to come."], ["Read it here", "Everything is added up and locked at the end of each day. After that, only the admin can change it."]].map(([a, b], i) => (
                    <li key={a}><span className="bank-ring" aria-hidden="true">{i + 1}</span><div><h3>{a}</h3><p>{b}</p></div></li>
                  ))}
                </ol>
                <Link className="btn btn--primary" to="/premium/seller">Go to my desk</Link>
                {mode === "mock" ? <button type="button" className="btn" onClick={() => void loadSample()} data-testid="sl-sample">Show me a filled-in ledger</button> : null}
              </section>
            ) : (
              <OverviewDesk {...props} allSold={allSold} feed={feed} loading={loading} error={error}
                asks={<>
                  {said}
                  {rows.filter((r) => r.firstToConfirm).map((r) => <Link key={r.bundle.id} className="bank-ask" to="/premium/prizes" data-testid="sl-confirm">{askText(r)} <b>Answer</b></Link>)}
                  {openPrice ? <Link className="bank-ask" to="/premium/today" data-testid="sl-price">{priceText} <b>Add the price</b></Link> : noPrice.length ? <button type="button" className="bank-ask" onClick={() => setOpen(noPrice[0]?.id ?? null)} data-testid="sl-price">{priceText} <b>Ask the admin to add it</b></button> : null}
                </>}
                foot={mode === "mock" ? (
                  <div className="bank-do__more">
                    <button type="button" onClick={() => void loadSample()} data-testid="sl-sample">{hasSample ? "Reload demo month" : "Try a demo month"}</button>
                    {hasSample ? <button type="button" onClick={clearSample} data-testid="sl-sample-clear">Remove demo month</button> : null}
                  </div>
                ) : null} />
            )}
          </>
        )}

        <p className="sl-keep">Kept on this phone only. Tickets are deleted 90 days after their draw. Edit history stays.</p>
        <DemoNotice />
        {openRow ? <BundleSheet r={openRow} now={now} ledger={ledger} onClose={() => setOpen(null)} /> : null}
        {openSale ? <SaleSheet key={openSale.key} l={openSale} now={now} ledger={ledger} onClose={() => setSale(null)} /> : null}
      </div>
    </Guard>
  );
}
