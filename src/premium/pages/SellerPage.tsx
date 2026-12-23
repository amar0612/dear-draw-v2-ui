import { useState } from "react";
import { Link } from "react-router";
import { IconCamera, IconMap, IconMic, IconStore } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { availableIn } from "../availability";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { VoiceFinder } from "../components/VoiceFinder";
import { drawInstant } from "../draws";
import { goTo, usePageAction } from "../pageAction";
import { batchCount, type StockBatch } from "../receipt";
import { premiumStore, RETENTION_DAYS, usePremium } from "../store";
import { AddTickets, ReceiptArt, TicketArt, type AddWay } from "../desk/AddTickets";
import { DayFeed } from "../desk/DayFeed";
import { DayGuide, SetupSteps } from "../desk/Guide";
import { clearSample, isSample, loadSample } from "../desk/sample";
import { ShopNameSheet } from "../desk/ShopName";
import { ShopCard } from "../desk/ShopCard";
import { Shopfront } from "../desk/Shopfront";
import { StockRack } from "../desk/StockRack";
import "../desk/desk.css";
import "../desk/paper.css";
import { CallRequests } from "../components/CallRequests";
import { useAutoOffline } from "../autoOffline";

export function SellerPage() {
  const now = useNow(60_000).getTime();
  const state = usePremium();
  const { seller, calls } = state;
  const [adding, setAdding] = useState<AddWay | null>(null);
  const [naming, setNaming] = useState(false);
  const [picking, setPicking] = useState(false);

  const setProfile = (patch: Partial<typeof seller>) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, ...patch } }));
  const offlineNote = useAutoOffline();

  const groups = new Map<string, StockBatch[]>();
  for (const b of [...seller.batches].sort((x, y) => x.drawDate.localeCompare(y.drawDate) || x.slot.localeCompare(y.slot) || x.from - y.from)) {
    const k = `${b.drawDate}|${b.slot}`;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const entries = [...groups.entries()];
  const upcoming = entries.filter(([k]) => { const [d = "", s = "1pm"] = k.split("|"); return drawInstant(d, s as StockBatch["slot"]) > now; });
  const past = entries.filter((e) => !upcoming.includes(e));
  const openNumbers = upcoming.reduce((n, [, bs]) => n + bs.reduce((m, b) => m + availableIn(b).length, 0), 0);

  const ready = !!seller.name.trim() && !!seller.loc && upcoming.length > 0 && seller.sharing;
  const sample = isSample(state);
  const empty = !seller.name && !seller.loc && !seller.batches.length;
  const stockNow = upcoming.flatMap(([, bs]) => bs);
  const allNow = stockNow.reduce((n, b) => n + batchCount(b), 0);
  const toAdd = () => setAdding("scan");
  const toSell = () => (stockNow.length ? goTo("desk-sec-find") : toAdd());
  usePageAction((a) => {
    if (a === "add") toAdd();
    if (a === "sell") toSell();
    if (a === "calls") goTo("desk-sec-calls");
  });
  const waiting = (calls ?? []).filter((c) => c.shopId === "own").length;

  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <Shopfront seller={seller} now={now} upcoming={stockNow} openNumbers={openNumbers} note={offlineNote.note} onRename={() => setNaming(true)} onChange={(patch) => { setProfile(patch); offlineNote.clear(); }} />
      {sample ? (
        <p className="desk__sample">This is a made-up sample shop. <button type="button" onClick={clearSample} data-testid="clear-sample">Clear it and start mine</button></p>
      ) : null}

      {ready ? null : (
        <SetupSteps
          onSample={empty ? loadSample : null}
          steps={[
            { title: "Name your shop", text: "Customers see this name on the map and on your board above.", done: !!seller.name.trim(), action: "Type the name", go: () => setNaming(true) },
            { title: "Put it on the map", text: "Tap your place on the map, or use your phone's location.", done: !!seller.loc, action: "Open the map", go: () => setPicking(true) },
            { title: "Add your tickets", text: "Photograph the agency receipt, or type the numbers in.", done: upcoming.length > 0, action: "Add tickets", go: toAdd },
            { title: "Go live", text: "Raise the shutter so customers nearby can find you.", done: seller.sharing && upcoming.length > 0, action: "Open the shop", go: () => setProfile({ sharing: true }) }
          ]}
        />
      )}

      <dl className="till" aria-label="Your counter now">
        <div><dt>Numbers left</dt><dd data-testid="open-numbers">{openNumbers}</dd></div>
        <div><dt>Sold out</dt><dd>{allNow - openNumbers}</dd></div>
        <div><dt>Calls waiting</dt><dd>{waiting}</dd></div>
      </dl>
      <nav className="quick quick--desk" aria-label="Quick actions">
        <button type="button" onClick={toAdd}><IconCamera aria-hidden="true" />Add tickets</button>
        <button type="button" disabled={!stockNow.length} onClick={toSell}><IconMic aria-hidden="true" />Sell a number</button>
        <button type="button" onClick={() => goTo("desk-sec-shop")}><IconStore aria-hidden="true" />My shop</button>
        <Link to="/premium/explore"><IconMap aria-hidden="true" />Customer view</Link>
      </nav>

      <CallRequests />
      <DayFeed batches={seller.batches} now={now} onAdd={toAdd} />
      <DayGuide open={!ready} />
      {seller.batches.length ? <VoiceFinder batches={seller.batches} now={now} /> : null}

      <section className="intake paper" id="desk-sec-add" data-jump aria-labelledby="add-title">
        <h2 id="add-title">Add tickets</h2>
        <div className="intake__ways">
          <button type="button" onClick={() => setAdding("scan")} data-testid="add-scan"><ReceiptArt /><b>Take a photo</b><span>The whole agency receipt at once</span></button>
          <button type="button" onClick={() => setAdding("manual")} data-testid="add-type"><TicketArt /><b>Type it in</b><span>One ticket, or a row of numbers</span></button>
        </div>
      </section>

      <section className="racks" id="desk-sec-stock" data-jump aria-labelledby="stock-title">
        <h2 id="stock-title">Your tickets</h2>
        {upcoming.length ? <p className="sec-hint">Tap a bundle to see its numbers and mark what has sold.</p> : (
          <div className="racks__empty">
            <div className="racks__line" aria-hidden="true"><i /><i /><i /><i /></div>
            <p>Your next bundles will hang here.</p>
            <button type="button" className="btn btn--primary" onClick={toAdd}>Add tickets</button>
          </div>
        )}
        <StockRack groups={upcoming} />
        {past.length ? (
          <details className="stock-past">
            <summary>Past draws ({past.reduce((n, [, bs]) => n + bs.length, 0)} bundles)</summary>
            <StockRack groups={past} />
          </details>
        ) : null}
        <p className="card__meta">After a draw, its tickets are hidden from customers. They are deleted after {RETENTION_DAYS} days.</p>
      </section>
      <ShopCard seller={seller} picking={picking} onPicking={setPicking} onName={() => setNaming(true)} onChange={setProfile} />

      <DemoNotice />
      {adding ? <AddTickets way={adding} onClose={() => setAdding(null)} /> : null}
      {naming ? <ShopNameSheet seller={seller} onClose={() => setNaming(false)} /> : null}
    </div>
  );
}
