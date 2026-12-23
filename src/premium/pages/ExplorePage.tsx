import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { IconLock, IconPin, IconSearch, IconStore, IconUnlock } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { canSee, parseNumberQuery, searchNumber, stockSummary, type Access, type Match } from "../availability";
import type { MapShop } from "../components/DemoMap";
import { AreaMap } from "../components/AreaMap";
import { CustomerShell } from "../customer/CustomerShell";
import { Sheet } from "../components/Sheet";
import { ShopSheet } from "../components/ShopSheet";
import { nextDrawDate, nextSlot, SLOTS } from "../draws";
import { distKm, formatKm, FREE_RADIUS_KM } from "../geo";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import { DEMO_PASS_PRICE, DEMO_ZONE_PRICE, PASS_DAYS, premiumStore, usePremium, ZONE_UNLOCK_DAYS } from "../store";
import { useDemoWorld } from "../useWorld";
import { DEMO_HOME } from "../world";
import { LIVE_REFRESH_MS } from "../live";
import { LivePulse } from "../components/LivePulse";
import { zoneOf, type Zone } from "../zones";

const pad = (n: number) => String(n).padStart(5, "0");

function unlockZone(id: string) {
  premiumStore().update((s) => ({ ...s, customer: { ...s.customer, unlocked: { ...s.customer.unlocked, [id]: Date.now() + ZONE_UNLOCK_DAYS * 86400_000 } } }));
}

function MatchRow({ m, home, onOpen, onZone }: { m: Match; home: Access["home"]; onOpen: (id: string) => void; onZone: (id: string) => void }) {
  const diff = m.diff === 0 ? null : `${m.diff > 0 ? "+" : "−"}${Math.abs(m.diff)}`;
  return (
    <li className={m.visible ? undefined : "is-locked"}>
      <span className="cx-match__num">
        {m.batch.series} {pad(m.num)}
        {diff ? <small>{diff}</small> : null}
        {m.more ? <small>+{m.more} more nearby</small> : null}
      </span>
      {m.visible ? (
        <button type="button" onClick={() => onOpen(m.shop.id)}>
          <IconStore aria-hidden="true" /> {m.shop.name}
          {home ? <> · {formatKm(distKm(home, m.shop.loc))}</> : null}
        </button>
      ) : (
        <button type="button" onClick={() => m.zone && onZone(m.zone.id)}>
          <IconLock aria-hidden="true" /> Zone {m.zone?.id} · unlock
        </button>
      )}
    </li>
  );
}

export function ExplorePage() {
  // Re-read the shops' stock on every live refresh, so sales show up by themselves.
  const now = useNow(LIVE_REFRESH_MS).getTime();
  const { shops, zones } = useDemoWorld(now);
  const { customer } = usePremium();
  const [asked] = useSearchParams();
  const [slot, setSlot] = useState<DrawSlot>(() => nextSlot(Date.now()));
  const date = nextDrawDate(slot, now);
  const [query, setQuery] = useState("");
  const [shopId, setShopId] = useState<string | null>(() => (asked.get("shop") === "own" ? "own" : null));
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [allShops, setAllShops] = useState(false);

  const home = customer.home;
  const statePass = !!customer.passUntil && customer.passUntil > now;
  const unlocked = useMemo(() => new Set(Object.entries(customer.unlocked).filter(([, u]) => u > now).map(([id]) => id)), [customer.unlocked, now]);
  const access: Access = useMemo(() => ({ home, unlocked, statePass }), [home, unlocked, statePass]);

  const q = parseNumberQuery(query);
  const result = useMemo(() => (q && home ? searchNumber(shops, zones, q, slot, date, access) : null), [q?.num, q?.series, home, shops, zones, slot, date, access]); // eslint-disable-line react-hooks/exhaustive-deps
  const hitIds = new Set(result?.exact.map((m) => m.shop.id));

  const mapShops: MapShop[] = shops.map((shop) => ({ shop, visible: !!home && canSee(shop, zoneOf(zones, shop.loc), access), hit: hitIds.has(shop.id) }));
  const visible = mapShops.filter((m) => m.visible).map((m) => m.shop);
  const hiddenCount = mapShops.length - visible.length;
  const list = home ? [...visible].sort((a, b) => distKm(home, a.loc) - distKm(home, b.loc)) : [];
  const openShop = shops.find((s) => s.id === shopId) ?? null;
  const zone: Zone | null = zones.find((z) => z.id === zoneId) ?? null;

  return (
    <CustomerShell>
      <header className="lx-head">
        <div>
          <h1>Find tickets</h1>
          <p>Search a number and see which shops near you have it for the next draw.</p>
        </div>
        {home ? (
          <div className="lx-head__actions">
            <button type="button" className="lx-btn" aria-pressed={moving} onClick={() => setMoving((m) => !m)}>
              <IconPin aria-hidden="true" /> {moving ? "Tap the map" : "Move me"}
            </button>
          </div>
        ) : null}
      </header>

      {!home ? (
        <section className="lx-card cx-empty" data-testid="locate-card">
          <span className="lx-ico lx-ico--violet"><IconPin aria-hidden="true" /></span>
          <h2>Turn on location</h2>
          <p>Shops within {FREE_RADIUS_KM} km of you are free to see. The demo places you in central Cooch Behar, on a real map with made-up shops.</p>
          <button type="button" className="lx-btn lx-btn--primary" onClick={() => premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: DEMO_HOME } }))}>
            Turn on location
          </button>
        </section>
      ) : null}

      <section className="lx-card cx-search" aria-label="Draw and number">
        <div className="lx-card__top">
          <div className="lx-seg" role="group" aria-label="Draw">
            {SLOTS.map((sl) => (
              <button key={sl} type="button" aria-pressed={slot === sl} aria-label={SLOT_LABEL[sl]} onClick={() => setSlot(sl)}>{SLOT_LABEL[sl].replace(/^Dear /, "")}</button>
            ))}
          </div>
          <LivePulse at={now} />
        </div>
        <label className="cx-search__box">
          <IconSearch aria-hidden="true" />
          <span className="visually-hidden">Ticket number</span>
          <input inputMode="text" autoComplete="off" placeholder="Ticket number, e.g. 54650 or 78G 54650" value={query} onChange={(e) => setQuery(e.target.value.toUpperCase())} data-testid="find-input" />
        </label>
        <span className="lx-sub">Stock for the {SLOT_LABEL[slot]} draw on {date}.</span>
        {query && !q ? <p className="cx-err">Type a 5-digit number, with or without its series (78G 54650).</p> : null}
        {q && !home ? <p className="lx-sub">Turn on location to search shops.</p> : null}
      </section>

      {result ? (
        <section className="lx-card cx-results" aria-live="polite" data-testid="find-results">
          {result.exact.length ? (
            <>
              <h2>{pad(q?.num ?? 0)} is available at {result.exact.length} {result.exact.length === 1 ? "place" : "places"} you can see</h2>
              <ul className="cx-match">
                {result.exact.map((m) => <MatchRow key={`${m.shop.id}-${m.batch.id}`} m={m} home={home} onOpen={setShopId} onZone={setZoneId} />)}
              </ul>
            </>
          ) : null}
          {result.locked.length ? (
            <>
              <span className="lx-card__label"><IconLock className="inline-icon" aria-hidden="true" /> Also in {result.locked.reduce((n, l) => n + l.shops, 0)} {result.locked.length === 1 ? "shop" : "shops"} in locked zones</span>
              <div className="cx-locked">
                {result.locked.map((l) => (
                  <button key={l.zone.id} type="button" onClick={() => setZoneId(l.zone.id)}>Zone {l.zone.id} · {l.shops} {l.shops === 1 ? "shop" : "shops"}</button>
                ))}
              </div>
            </>
          ) : null}
          {!result.exact.length && !result.locked.length ? (
            <>
              <h2>{pad(q?.num ?? 0)} is not in stock anywhere for this draw</h2>
              {result.nearby.length ? (
                <>
                  <span className="lx-sub">The nearest numbers in stock, within ±100:</span>
                  <ul className="cx-match">
                    {result.nearby.map((m) => <MatchRow key={`${m.shop.id}-${m.batch.id}-${m.num}`} m={m} home={home} onOpen={setShopId} onZone={setZoneId} />)}
                  </ul>
                </>
              ) : (
                <span className="lx-sub">No shop has a number within ±100 of it either.</span>
              )}
            </>
          ) : null}
        </section>
      ) : null}

      {home ? (
        <div className="cx-kpis">
          <div className="lx-card"><b>{visible.length}</b><span>Shops you see</span></div>
          <div className="lx-card"><b>{hiddenCount}</b><span>Hidden shops</span></div>
          <div className="lx-card"><b>{statePass ? zones.length : unlocked.size}/{zones.length}</b><span>Zones open</span></div>
        </div>
      ) : null}

      <div className="lx-grid lx-grid--2">
        <section className="lx-card cx-map">
          <div className="cx-map__head">
            <h2>{home ? "Map" : "Cooch Behar district"}</h2>
            {moving ? <span className="lx-sub">Tap the map to place yourself</span> : null}
          </div>
          <div className="cx-map__frame">
            <AreaMap
              key={home ? "located" : "world"}
              label="Map of Cooch Behar district with demo lottery shops and zones"
              shops={mapShops}
              zones={zones}
              home={home}
              unlocked={unlocked}
              statePass={statePass}
              selectedShop={shopId}
              selectedZone={zoneId}
              picking={moving}
              onSelectShop={setShopId}
              onSelectZone={(id) => {
                if (!statePass && !unlocked.has(id)) setZoneId(id);
              }}
              onPick={(p) => {
                premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: p } }));
                setMoving(false);
              }}
            />
          </div>
          <ul className="cx-legend map-legend">
            <li><i className="lg-me" /> You</li>
            <li><i className="lg-free" /> Free {FREE_RADIUS_KM} km</li>
            <li><i className="lg-shop" /> Shop</li>
            <li><i className="lg-fog" /> Hidden</li>
            <li><i className="lg-lock" /> Locked zone</li>
          </ul>
        </section>

        <div className="lx-grid">
          <section className="lx-card cx-access" aria-label="Your access">
            <div>
              <span className="lx-card__label">Your access</span>
              <p>
                {statePass ? "State pass active · every zone is open" : <>Free {FREE_RADIUS_KM} km circle · {unlocked.size} of {zones.length} zones unlocked</>}
              </p>
            </div>
            {!statePass ? (
              <button type="button" className="lx-btn" onClick={() => setPassOpen(true)}>State pass · ₹{DEMO_PASS_PRICE}/month</button>
            ) : null}
          </section>

          {home ? (
            <section className="lx-card" aria-labelledby="shops-title">
              <div className="lx-card__top">
                <h2 id="shops-title">Shops you can see</h2>
                <span className="lx-ico lx-ico--violet"><IconStore aria-hidden="true" /></span>
              </div>
              <ul className="cx-shops">
                {(allShops ? list : list.slice(0, 8)).map((shop) => {
                  const st = stockSummary(shop, slot, date);
                  return (
                    <li key={shop.id}>
                      <button type="button" className={`cx-shop${hitIds.has(shop.id) ? " is-hit" : ""}`} onClick={() => setShopId(shop.id)} aria-label={`${shop.name}, ${formatKm(distKm(home, shop.loc))}, ${st.available} numbers available`}>
                        <span className="cx-shop__av" aria-hidden="true">{shop.name.replace(/^[^A-Za-z]*/, "").charAt(0)}</span>
                        <span className="cx-shop__t">
                          <span className="cx-shop__name">
                            {shop.name}
                            {shop.own ? <span className="cx-badge">Your shop</span> : null}
                            {st.listed && !st.available ? <span className="cx-badge cx-badge--out">Out of stock</span> : null}
                          </span>
                          <span className="cx-shop__meta">{formatKm(distKm(home, shop.loc))}{st.soldOut ? ` · ${st.soldOut} sold out` : ""}</span>
                        </span>
                        <span className="cx-shop__n"><b>{st.available}</b><small>available</small></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {list.length > 8 ? (
                <button type="button" className="lx-btn cx-more" onClick={() => setAllShops((v) => !v)}>{allShops ? "Show fewer" : `Show all ${list.length} shops`}</button>
              ) : null}
              {hiddenCount ? (
                <span className="lx-sub"><IconLock className="inline-icon" aria-hidden="true" /> {hiddenCount} more shops are outside your circle, in locked zones.</span>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>

      {openShop ? <ShopSheet shop={openShop} slot={slot} date={date} home={home} highlight={result?.exact.some((m) => m.shop.id === openShop.id) ? (q?.num ?? null) : null} onClose={() => setShopId(null)} /> : null}

      {zone ? (
        <Sheet title={`Zone ${zone.id}`} eyebrow="Locked zone" onClose={() => setZoneId(null)} testId="zone-sheet">
          <p className="popup__summary">
            <strong>{zone.shopCount}</strong> {zone.shopCount === 1 ? "shop" : "shops"} · about {Math.round(zone.size)} × {Math.round(zone.size)} km.{" "}
            {zone.size >= 15 ? "A large zone: shops are spread out here." : "A small zone: shops are close together here."}
          </p>
          <p className="card__meta">Unlocking shows every shop in this zone, with its location and tickets, for 1 week.</p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn--primary"
              data-testid="unlock-zone"
              onClick={() => {
                unlockZone(zone.id);
                setZoneId(null);
              }}
            >
              <IconUnlock aria-hidden="true" /> Unlock for 1 week · ₹{DEMO_ZONE_PRICE} (demo)
            </button>
            <button type="button" className="btn" onClick={() => { setZoneId(null); setPassOpen(true); }}>
              Or open every zone
            </button>
          </div>
          <p className="card__meta">Demo price. No payment is taken.</p>
        </Sheet>
      ) : null}

      {passOpen ? (
        <Sheet title="State pass" eyebrow="Every zone, for a month" onClose={() => setPassOpen(false)} testId="pass-sheet">
          <p className="popup__summary">
            Open all <strong>{zones.length}</strong> zones and every shop in the state for 1 month.
          </p>
          <div className="sheet-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                premiumStore().update((s) => ({ ...s, customer: { ...s.customer, passUntil: Date.now() + PASS_DAYS * 86400_000 } }));
                setPassOpen(false);
              }}
            >
              Start pass · ₹{DEMO_PASS_PRICE} for 1 month (demo)
            </button>
          </div>
          <p className="card__meta">Demo price. No payment is taken.</p>
        </Sheet>
      ) : null}

      {statePass || unlocked.size ? (
        <p className="card__meta">
          <button type="button" className="link-button" onClick={() => premiumStore().update((s) => ({ ...s, customer: { ...s.customer, unlocked: {}, passUntil: null } }))}>
            Reset demo unlocks
          </button>
        </p>
      ) : null}
    </CustomerShell>
  );
}
