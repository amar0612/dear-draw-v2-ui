import { useState } from "react";
import { Link } from "react-router";
import { IconCamera, IconLayers, IconMap, IconStore } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { TodayStream } from "../../seller/MoneyStream";
import { useBook } from "../../seller/useBook";
import { useShopLedger } from "../../seller/store";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { goTo, usePageAction } from "../pageAction";
import { SLOT_LABEL } from "../receipt";
import { allHeld, byDraw, countStock } from "../stock";
import { premiumStore, usePremium } from "../store";
import { AddTickets, ReceiptArt, TicketArt, type AddWay } from "../desk/AddTickets";
import { DayFeed } from "../desk/DayFeed";
import { endGreeting, useDrawCall, useGreeting } from "../desk/drawSeen";
import { DayGuide, SetupSteps } from "../desk/Guide";
import { clearSample, isSample, loadSample } from "../desk/sample";
import { CheckCard, CheckSheet } from "../check/CheckSheet";
import { ProofAsk } from "../admin/ProofAsk";
import { hasMoved } from "../check/practice";
import { ShopNameSheet } from "../desk/ShopName";
import { ShopCard } from "../desk/ShopCard";
import { Shopfront } from "../desk/Shopfront";
import "../desk/desk.css";
import "../desk/paper.css";
import "../desk/tickets.css";
import { goLive } from "../shopOpen";
import { ThemeSheet } from "../storefront/ThemeSheet";

export function SellerPage() {
  const now = useNow(60_000).getTime();
  const state = usePremium();
  const { seller } = state;
  const [adding, setAdding] = useState<AddWay | null>(null);
  const [naming, setNaming] = useState(false);
  const [theming, setTheming] = useState(false);
  const [picking, setPicking] = useState(false);
  const [checking, setChecking] = useState(false);

  const setProfile = (patch: Partial<typeof seller>) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, ...patch } }));

  const { rows, sold } = useBook(now);
  const draws = byDraw(seller.batches).filter((g) => g.at > now);
  const stockNow = draws.flatMap((g) => g.batches);
  const { left: openNumbers, sold: soldNow } = countStock(stockNow);

  // Until the shop has opened once, the four steps come first.
  const ready = !!seller.hasOpened;
  const greeting = useGreeting();
  const stage = seller.check?.stage === "checked" && hasMoved(seller.check.details, seller.loc) ? "none" : seller.check?.stage ?? "none";
  const call = useDrawCall(useShopLedger().bundles, now).length > 0;
  const sample = isSample(state);
  const empty = !seller.name && !seller.loc && !seller.batches.length;
  const toAdd = () => setAdding("scan");
  usePageAction((a) => {
    if (a === "add") toAdd();
  });

  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <Shopfront seller={seller} now={now} upcoming={stockNow} openNumbers={openNumbers} onRename={() => setNaming(true)} onThemes={() => setTheming(true)} onChange={setProfile} />
      {sample ? (
        <p className="desk__sample">This is a made-up sample shop. <button type="button" onClick={clearSample} data-testid="clear-sample">Clear it and start mine</button></p>
      ) : null}

      <ProofAsk />
      {ready && stage !== "checked" ? <CheckCard stage={stage} onOpen={() => setChecking(true)} /> : null}

      <dl className="till" aria-label="Your counter now">
        <div><dt>Numbers left</dt><dd data-testid="open-numbers">{openNumbers}</dd></div>
        <div><dt>Sold</dt><dd>{soldNow}</dd></div>
        <div><dt>On hold</dt><dd>{allHeld(seller.batches, now).length}</dd></div>
      </dl>
      <nav className="quick quick--desk" aria-label="Quick actions">
        <button type="button" onClick={toAdd}><IconCamera aria-hidden="true" />Add tickets</button>
        <Link to="/premium/tickets"><IconLayers aria-hidden="true" />My tickets</Link>
        <button type="button" onClick={() => goTo("desk-sec-shop")}><IconStore aria-hidden="true" />My shop</button>
        <Link to="/premium/explore"><IconMap aria-hidden="true" />Customer view</Link>
      </nav>

      <DayFeed batches={seller.batches} rows={rows} now={now} onAdd={toAdd} />
      <TodayStream rows={rows} sold={sold} now={now} />
      <DayGuide open={!ready} />

      <section className="intake paper" id="desk-sec-add" data-jump aria-labelledby="add-title">
        <h2 id="add-title">Add tickets</h2>
        <div className="intake__ways">
          <button type="button" onClick={() => setAdding("scan")} data-testid="add-scan"><ReceiptArt /><b>Take a photo</b><span>The whole agency receipt at once</span></button>
          <button type="button" onClick={() => setAdding("manual")} data-testid="add-type"><TicketArt /><b>Type it in</b><span>One ticket, or a row of numbers</span></button>
        </div>
      </section>

      {draws.length ? (
        <section className="desk-tix" aria-labelledby="stock-title">
          <h2 id="stock-title">Your tickets</h2>
          <ul>
            {draws.slice(0, 3).map((g) => {
              const n = countStock(g.batches);
              return <li key={g.key} data-tone={g.slot === "1pm" ? "sun" : g.slot === "6pm" ? "dusk" : "night"}><b>{SLOT_LABEL[g.slot].replace("Dear ", "")}</b><strong>{n.left}</strong><small>{n.left ? "left" : "Out of stock"}</small></li>;
            })}
          </ul>
          <Link to="/premium/tickets" className="btn btn--primary">Open your tickets</Link>
        </section>
      ) : null}
      <ShopCard seller={seller} picking={picking} onPicking={setPicking} onName={() => setNaming(true)} onChange={setProfile} onCheck={() => setChecking(true)} checked={stage === "checked"} />

      <DemoNotice />
      {call || (ready && !(greeting && !seller.sharing)) ? null : (
        <SetupSteps
          {...(seller.hasOpened ? { onClose: endGreeting } : {})} {...(empty ? { onSample: () => { loadSample(); endGreeting(); } } : {})}
          foot={seller.hasOpened ? <button type="button" className="btn" onClick={endGreeting}>Not now</button> : <div className="setup__foot"><Link to="/premium" className="btn">Sign out</Link></div>}
          steps={[
            { title: "Name your shop", text: "Customers see this name on the map and on your board.", done: !!seller.name.trim(), action: "Type the name", go: () => setNaming(true) },
            { title: "Put it on the map", text: "Tap your place on the map, or use your phone's location.", done: !!seller.loc, action: "Open the map", go: () => setPicking(true) },
            { title: "Add your tickets", text: "Photograph the agency receipt, or type the numbers in.", done: stockNow.length > 0, action: "Add tickets", go: toAdd },
            { title: "Go live", text: "Raise the shutter so customers nearby can find you.", done: seller.sharing && stockNow.length > 0, action: "Open the shop", go: goLive }
          ]}
        />
      )}
      {adding ? <AddTickets way={adding} onClose={() => setAdding(null)} /> : null}
      {theming ? <ThemeSheet seller={seller} now={now} tickets={stockNow} onPick={(theme) => setProfile({ theme })} onClose={() => setTheming(false)} /> : null}
      {checking && !picking && !naming ? <CheckSheet seller={seller} onClose={() => setChecking(false)} onPlace={() => setPicking(true)} onName={() => setNaming(true)} /> : null}
      {naming ? <ShopNameSheet seller={seller} onClose={() => setNaming(false)} /> : null}
    </div>
  );
}
