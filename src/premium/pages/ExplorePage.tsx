import { useMemo, useState } from "react";
import { PageHead } from "../../components/PageHead";
import { IconLock, IconPin, IconSearch, IconStore, IconUnlock } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { canSee, parseNumberQuery, searchNumber, stockSummary, type Access, type Match } from "../availability";
import type { MapShop } from "../components/DemoMap";
import { AreaMap } from "../components/AreaMap";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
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
    <li className={`find-row${m.visible ? "" : " is-locked"}`}>
      <span className="find-row__num">
        <span className="ticket-series">{m.batch.series}</span> {pad(m.num)}
        {diff ? <span className="find-row__diff">{diff}</span> : null}
        {m.more ? <span className="find-row__more">+{m.more} more nearby</span> : null}
      </span>
      {m.visible ? (
        <button type="button" className="find-row__shop" onClick={() => onOpen(m.shop.id)}>
          <IconStore aria-hidden="true" /> {m.shop.name}
          {home ? <span className="find-row__dist">{formatKm(distKm(home, m.shop.loc))}</span> : null}
        </button>
      ) : (
        <button type="button" className="find-row__shop" onClick={() => m.zone && onZone(m.zone.id)}>
          <IconLock aria-hidden="true" /> A shop in zone {m.zone?.id} · unlock to see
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
  const [slot, setSlot] = useState<DrawSlot>(() => nextSlot(Date.now()));
  const date = nextDrawDate(slot, now);
  const [query, setQuery] = useState("");
  const [shopId, setShopId] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [passOpen, setPassOpen] = useState(false);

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
    <div className="premium-page">
      <DemoNotice />
      <DashboardTabs side="customer" />
      <PageHead eyebrow="Premium · Customer" title="Find tickets near you" lede={`Shops within ${FREE_RADIUS_KM} km of you are free to see. Unlock a zone, or take a state pass, to see shops further away.`} />

      {!home ? (
        <section className="card hud locate-card" data-testid="locate-card">
          <IconPin aria-hidden="true" className="locate-card__icon" />
          <div>
            <h2 className="card__title">Turn on location</h2>
            <p className="card__meta">The demo places you in central Cooch Behar, on a real map with made-up shops. You can move yourself on the map afterwards.</p>
          </div>
          <button type="button" className="btn btn--primary" onClick={() => premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: DEMO_HOME } }))}>
            Turn on location
          </button>
        </section>
      ) : null}

      <section className="find-controls" aria-label="Draw and number">
        <div className="chips" role="group" aria-label="Draw">
          {SLOTS.map((sl) => (
            <button key={sl} type="button" className="chip" aria-pressed={slot === sl} onClick={() => setSlot(sl)}>
              {SLOT_LABEL[sl]}
            </button>
          ))}
        </div>
        <label className="search__box find-search">
          <IconSearch className="search__icon" aria-hidden="true" />
          <span className="visually-hidden">Ticket number</span>
          <input className="search__input" inputMode="text" autoComplete="off" placeholder="Search a number, e.g. 54650 or 78G 54650" value={query} onChange={(e) => setQuery(e.target.value.toUpperCase())} data-testid="find-input" />
        </label>
        <p className="card__meta">
          Stock for the {SLOT_LABEL[slot]} draw on {date}.
        </p>
      </section>

      {query && !q ? <p className="field__error">Type a 5-digit number, with or without its series (78G 54650).</p> : null}
      {q && !home ? <p className="card__meta">Turn on location to search shops.</p> : null}

      {result ? (
        <section className="card hud find-results" aria-live="polite" data-testid="find-results">
          {result.exact.length ? (
            <>
              <h2 className="card__title">
                {pad(q?.num ?? 0)} is available at {result.exact.length} {result.exact.length === 1 ? "place" : "places"} you can see
              </h2>
              <ul className="find-list">
                {result.exact.map((m) => (
                  <MatchRow key={`${m.shop.id}-${m.batch.id}`} m={m} home={home} onOpen={setShopId} onZone={setZoneId} />
                ))}
              </ul>
            </>
          ) : null}
          {result.locked.length ? (
            <div className="find-locked">
              <h3 className="find-locked__title">
                <IconLock aria-hidden="true" /> Also in {result.locked.reduce((n, l) => n + l.shops, 0)} {result.locked.length === 1 ? "shop" : "shops"} in locked zones
              </h3>
              <div className="chips">
                {result.locked.map((l) => (
                  <button key={l.zone.id} type="button" className="chip" onClick={() => setZoneId(l.zone.id)}>
                    Zone {l.zone.id} · {l.shops} {l.shops === 1 ? "shop" : "shops"}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {!result.exact.length && !result.locked.length ? (
            <>
              <h2 className="card__title">{pad(q?.num ?? 0)} is not in stock anywhere for this draw</h2>
              {result.nearby.length ? (
                <>
                  <p className="card__meta">The nearest numbers in stock, within ±100:</p>
                  <ul className="find-list">
                    {result.nearby.map((m) => (
                      <MatchRow key={`${m.shop.id}-${m.batch.id}-${m.num}`} m={m} home={home} onOpen={setShopId} onZone={setZoneId} />
                    ))}
                  </ul>
                </>
              ) : (
                <p className="card__meta">No shop has a number within ±100 of it either.</p>
              )}
            </>
          ) : null}
        </section>
      ) : null}

      <section className="card hud map-card">
        <div className="map-card__head">
          <p className="hud-label">
            {home ? `${visible.length} shops visible · ${hiddenCount} hidden` : "Cooch Behar district · demo shops"}
          </p>
          <LivePulse at={now} />
          {home ? (
            <button type="button" className="chip" aria-pressed={moving} onClick={() => setMoving((m) => !m)}>
              {moving ? "Tap the map to place yourself" : "Move my location"}
            </button>
          ) : null}
        </div>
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
        <ul className="map-legend">
          <li><i className="lg-me" /> You</li>
          <li><i className="lg-free" /> Free {FREE_RADIUS_KM} km circle</li>
          <li><i className="lg-shop" /> Shop you can see</li>
          <li><i className="lg-fog" /> Hidden shop</li>
          <li><i className="lg-lock" /> Locked zone (tap to unlock)</li>
        </ul>
      </section>

      <section className="access-bar card hud" aria-label="Your access">
        <div>
          <p className="hud-label">Your access</p>
          <p>
            {statePass ? (
              <strong>State pass active · every zone is open</strong>
            ) : (
              <>
                Free {FREE_RADIUS_KM} km circle · <strong>{unlocked.size}</strong> {unlocked.size === 1 ? "zone" : "zones"} unlocked of {zones.length}
              </>
            )}
          </p>
        </div>
        {!statePass ? (
          <button type="button" className="btn btn--primary" onClick={() => setPassOpen(true)}>
            State pass · ₹{DEMO_PASS_PRICE}/month
          </button>
        ) : null}
      </section>

      {home ? (
        <section className="section" aria-labelledby="shops-title">
          <div className="section__head">
            <h2 className="section__title" id="shops-title">
              Shops you can see
            </h2>
          </div>
          <ul className="shop-list">
            {list.map((shop) => {
              const st = stockSummary(shop, slot, date);
              return (
                <li key={shop.id}>
                  <button type="button" className={`shop-row${hitIds.has(shop.id) ? " is-hit" : ""}`} onClick={() => setShopId(shop.id)}>
                    <span className="shop-row__name">
                      <IconStore aria-hidden="true" /> {shop.name}
                      {shop.own ? <span className="badge badge--info">Your shop</span> : null}
                      {st.soldOut && !st.available ? <span className="badge">Out of stock</span> : null}
                    </span>
                    <span className="shop-row__meta">
                      {formatKm(distKm(home, shop.loc))} · {st.available} numbers available{st.soldOut ? ` · ${st.soldOut} sold out` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {hiddenCount ? (
            <p className="card__meta">
              <IconLock className="inline-icon" aria-hidden="true" /> {hiddenCount} more shops are outside your circle, in locked zones.
            </p>
          ) : null}
        </section>
      ) : null}

      {openShop ? <ShopSheet shop={openShop} slot={slot} date={date} home={home} highlight={result?.exact.some((m) => m.shop.id === openShop.id) ? (q?.num ?? null) : null} onClose={() => setShopId(null)} /> : null}

      {zone ? (
        <Sheet title={`Zone ${zone.id}`} eyebrow="Locked zone" onClose={() => setZoneId(null)} testId="zone-sheet">
          <p className="popup__summary">
            <strong>{zone.shopCount}</strong> {zone.shopCount === 1 ? "shop" : "shops"} · about {Math.round(zone.size)} × {Math.round(zone.size)} km.{" "}
            {zone.size >= 15 ? "A large zone: shops are spread out here." : "A small zone: shops are close together here."}
          </p>
          <p className="card__meta">Unlocking shows every shop in this zone, with its phone number, location and tickets, for 1 week.</p>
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
    </div>
  );
}
