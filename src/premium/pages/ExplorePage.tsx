import { useEffect, useMemo, useRef, useState, type CSSProperties, type UIEvent } from "react";
import { useSearchParams } from "react-router";
import { IconClose, IconLock, IconMoon, IconPin, IconSearch, IconStore, IconSun, IconSunset, IconUnlock } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { askText, openAsks, settleDemoAsks } from "../asks";
import { canSee, parseNumberQuery, searchNumber, stockSummary, type Access, type Match } from "../availability";
import type { MapShop } from "../components/DemoMap";
import { AreaMap } from "../components/AreaMap";
import { CustomerShell } from "../customer/CustomerShell";
import { Sheet } from "../components/Sheet";
import { ShopSheet } from "../components/ShopSheet";
import { drawInstant, nextDrawDate, nextSlot, SLOTS, untilDraw } from "../draws";
import { formatDrawDate } from "../../domain/time";
import { AWNING } from "../storefront/themes";
import { Scene } from "../storefront/StoreFront";
import { skyAt } from "../storefront/sky";
import { distKm, formatKm, FREE_RADIUS_KM } from "../geo";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import { DEMO_PASS_PRICE, DEMO_ZONE_PRICE, PASS_DAYS, premiumStore, usePremium, ZONE_UNLOCK_DAYS } from "../store";
import { useDemoWorld } from "../useWorld";
import { demoPlace, placeOff, placeOn, useMyPlace, type PlaceState } from "../useMyPlace";
import { AREAS_A_DAY, type Hold } from "../myPlace";
import { LIVE_REFRESH_MS } from "../live";
import { LivePulse } from "../components/LivePulse";
import { zoneOf, type Zone } from "../zones";

const pad = (n: number) => String(n).padStart(5, "0");

function unlockZone(id: string) {
  premiumStore().update((s) => ({ ...s, customer: { ...s.customer, unlocked: { ...s.customer.unlocked, [id]: Date.now() + ZONE_UNLOCK_DAYS * 86400_000 } } }));
}

function Awning({ theme = "basic" }: { theme?: string | undefined }) {
  const [a, b] = AWNING[theme] ?? ["#e8543f", "#fff4dc"];
  return <svg className="bz-awning" viewBox="0 0 160 22" preserveAspectRatio="none">{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${i * 20} 0h20v12a10 9 0 0 1-20 0z`} fill={i % 2 ? b : a} />)}</svg>;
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

const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Says why the shops are not shown yet, and what the customer can do about it. */
function PlaceCard({ state, hold }: { state: PlaceState; hold: Hold | null }) {
  const [title, text] =
    state === "finding" ? ["Finding you…", "Tap Allow if your phone asks. This can take a few seconds."]
    : state === "blocked" ? ["Location is blocked", "Allow location for Dear Draw in your phone's or browser's settings, then try again."]
    : state === "preview" ? ["GPS is off in this preview", "The preview is not allowed to ask your phone for its location. Use the demo location here. GPS works on the app's own website."]
    : state === "none" ? ["Couldn't find you", "Turn on GPS in your phone, or step near a window, then try again."]
    : state === "away" ? ["You are outside the demo map", "The demo shops are all in Cooch Behar district. Real shops will show wherever they join."]
    : hold?.reason === "jump" ? ["That was a very fast trip", `Your place changed faster than anyone can travel. Shops here open at ${clock(hold.until)}.`]
    : hold ? ["Free areas used for today", `You can see the shops in ${AREAS_A_DAY} different areas a day for free. The next one opens at ${clock(hold.until)}, or unlock a zone.`]
    : ["See the shops around you", `Shops within ${FREE_RADIUS_KM} km of you are free to see. Your place is used only while this map is open.`];
  const again = state === "blocked" || state === "none";
  return (
    <>
      <h2 role="status">{title}</h2>
      <p>{text}</p>
      {state === "off" || again ? <button type="button" className="lx-btn lx-btn--primary" onClick={() => { placeOff(); setTimeout(placeOn); }}>{again ? "Try again" : "Use my location"}</button> : null}
      {hold ? null : <button type="button" className="bz-demo" onClick={demoPlace}>Use the demo location <small>Central Cooch Behar, for testing</small></button>}
    </>
  );
}

export function ExplorePage() {
  // Re-read the shops' stock on every live refresh, so sales show up by themselves.
  const now = useNow(LIVE_REFRESH_MS).getTime();
  const { shops, zones } = useDemoWorld(now);
  const { customer, asks } = usePremium();
  const questions = openAsks(asks, now).filter((a) => a.shopId !== "own" || shops.some((s) => s.own)).reverse().slice(0, 4);
  const [asked] = useSearchParams();
  const [slot, setSlot] = useState<DrawSlot>(() => nextSlot(Date.now()));
  const date = nextDrawDate(slot, now);
  const [query, setQuery] = useState("");
  useEffect(settleDemoAsks, []);
  const [shopId, setShopId] = useState<string | null>(() => (asked.get("shop") === "own" ? "own" : null));
  const [zoneId, setZoneId] = useState<string | null>(null);
  const { state: place, hold } = useMyPlace();
  const [passOpen, setPassOpen] = useState(false);
  const [allShops, setAllShops] = useState(false);

  /** The stall in front in the row, which the map keeps in the middle. */
  const [row, setRow] = useState<string | null>(null);
  const settle = useRef(0);
  const onSwipe = (e: UIEvent<HTMLUListElement>) => {
    const ul = e.currentTarget;
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const left = ul.getBoundingClientRect().left;
      const first = [...ul.querySelectorAll<HTMLElement>("[data-row]")].find((li) => li.getBoundingClientRect().right - left > 80);
      setRow(first?.dataset.row ?? null);
    }, 160);
  };

  const home = customer.home;
  const statePass = !!customer.passUntil && customer.passUntil > now;
  const unlocked = useMemo(() => new Set(Object.entries(customer.unlocked).filter(([, u]) => u > now).map(([id]) => id)), [customer.unlocked, now]);
  const access: Access = useMemo(() => ({ home, unlocked, statePass }), [home, unlocked, statePass]);

  const q = parseNumberQuery(query);
  const result = useMemo(() => (q && home ? searchNumber(shops, zones, q, slot, date, access) : null), [q?.num, q?.series, home, shops, zones, slot, date, access]); // eslint-disable-line react-hooks/exhaustive-deps
  const hitIds = new Set(result?.exact.map((m) => m.shop.id));

  const mapShops: MapShop[] = shops.map((shop) => ({ shop, visible: !!home && canSee(shop, zoneOf(zones, shop.loc), access), left: stockSummary(shop, slot, date).available, hit: hitIds.has(shop.id) }));
  const visible = mapShops.filter((m) => m.visible).map((m) => m.shop);
  const hiddenCount = mapShops.length - visible.length;
  const stocked = new Set(mapShops.filter((m) => m.left).map((m) => m.shop.id));
  // The shops that have the number searched for, then those with any tickets, each nearest first.
  const rank = (s: { id: string }) => (hitIds.has(s.id) ? 0 : stocked.has(s.id) ? 1 : 2);
  const list = home ? [...visible].sort((a, b) => rank(a) - rank(b) || distKm(home, a.loc) - distKm(home, b.loc)) : [];
  const openShop = shops.find((s) => s.id === shopId) ?? null;
  const zone: Zone | null = zones.find((z) => z.id === zoneId) ?? null;

  const found = result?.exact.filter((m) => m.visible) ?? [];
  const nearestHit = found[0]?.shop.loc ?? null;
  // A search brings the nearest shop that has the number to the middle of the map.
  const look = useMemo(() => (nearestHit ? { x: nearestHit.x, y: nearestHit.y } : row ? (shops.find((s) => s.id === row)?.loc ?? null) : null), [nearestHit?.x, nearestHit?.y, row]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = statePass ? zones.length : unlocked.size;
  const at = drawInstant(date, slot);

  return (
    <CustomerShell>
      <header className="bz-head">
        <h1>Find tickets</h1>
        <p>Every shop near you, live on the map.</p>
      </header>

      <section className="bz-find" aria-label="Draw and number">
        <label className="bz-box">
          <IconSearch aria-hidden="true" />
          <span className="visually-hidden">Ticket number</span>
          <input inputMode="text" autoComplete="off" placeholder="54650 or 78G 54650" value={query} onChange={(e) => setQuery(e.target.value.toUpperCase())} data-testid="find-input" />
          {query ? <button type="button" aria-label="Clear the number" onClick={() => setQuery("")}><IconClose /></button> : null}
        </label>
        <div className="bz-draws" role="group" aria-label="Draw">
          {SLOTS.map((sl) => (
            <button key={sl} type="button" aria-pressed={slot === sl} aria-label={SLOT_LABEL[sl]} onClick={() => setSlot(sl)}>
              {sl === "1pm" ? <IconSun aria-hidden="true" /> : sl === "6pm" ? <IconSunset aria-hidden="true" /> : <IconMoon aria-hidden="true" />}{SLOT_LABEL[sl].replace(/^Dear /, "")}
            </button>
          ))}
        </div>
        <p className="bz-when">Tickets for {SLOT_LABEL[slot]}, {formatDrawDate(date, "short")} · draw {untilDraw(at - now)}</p>
        {query && !q ? <p className="bz-err">Type a 5-digit number, with or without its series (78G 54650).</p> : null}
        {q && !home ? <p className="bz-err">Turn on location to search shops.</p> : null}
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

      {questions.length ? (
        <ul className="bz-asks" aria-label="Your questions to shops" aria-live="polite">
          {questions.map((a) => {
            const r = a.reply;
            return <li key={a.id}><button type="button" data-state={r} onClick={() => { setSlot(a.slot); setShopId(a.shopId); }}><b>{askText(a)}</b><small>{a.shopName}</small><em>{r === "yes" ? "Yes · call" : r === "no" ? "No" : "Waiting"}</em></button></li>;
          })}
        </ul>
      ) : null}

      <section className="bz-map" aria-label="Map">
        <AreaMap
          key={home ? "located" : "world"}
          label="Map of Cooch Behar district with demo lottery shops and zones"
          shops={mapShops} zones={zones} home={home} unlocked={unlocked} statePass={statePass}
          selectedShop={shopId ?? found[0]?.shop.id ?? row} selectedZone={zoneId} look={look} sky={skyAt(now)}
          onSelectShop={setShopId}
          onSelectZone={(id) => { if (!statePass && !unlocked.has(id)) setZoneId(id); }}
        />
        {home ? <div className="bz-map__live"><LivePulse at={now} /></div> : null}
        {home ? <button type="button" className="bz-map__move" onClick={placeOff} data-testid="place-chip"><IconPin aria-hidden="true" /><span><b>{place === "demo" ? "Demo location" : "Your live location"}</b><small>Turn off</small></span></button> : null}
        {!home ? (
          <div className="bz-arrive" data-testid="locate-card">
            <svg viewBox="0 0 120 84" aria-hidden="true"><g className="bz-radar"><circle cx="60" cy="56" r="14" /><circle cx="60" cy="56" r="26" /><circle cx="60" cy="56" r="38" /></g><path d="M60 64C54 50 42 44 42 30a18 18 0 0 1 36 0c0 14-12 20-18 34z" fill="#ff6b4a" stroke="#fff" strokeWidth="3" /><circle cx="60" cy="30" r="7" fill="#fff" /></svg>
            <PlaceCard state={place} hold={hold} />
          </div>
        ) : null}
      </section>

      {home ? (
        <section className="bz-near" aria-labelledby="shops-title">
          <div className="bz-near__top">
            <h2 id="shops-title">Shops you can see</h2>
            <span>{list.length ? `${list.length} ${list.length === 1 ? "shop" : "shops"}` : ""}</span>
          </div>
          {list.length ? null : <p className="bz-err">No shop within {FREE_RADIUS_KM} km. Tap a misty zone on the map to open it.</p>}
          <ul className={allShops ? "bz-stalls is-all" : "bz-stalls"} onScroll={allShops ? undefined : onSwipe}>
            {(allShops ? list : list.slice(0, 10)).map((shop) => {
              const st = stockSummary(shop, slot, date);
              return (
                <li key={shop.id} data-row={shop.id}>
                  <button type="button" className={`bz-stall${hitIds.has(shop.id) ? " is-hit" : ""}`} onClick={() => setShopId(shop.id)} aria-label={`${shop.name}, ${formatKm(distKm(home, shop.loc))}, ${st.available} numbers available`}>
                    <span className="bz-stall__art" data-none={!st.available || undefined} aria-hidden="true"><Awning theme={shop.theme} /><Scene theme={shop.theme ?? "basic"} /></span>
                    <b>{shop.name}</b>
                    <small>{shop.own ? "Your shop" : formatKm(distKm(home, shop.loc))}</small>
                    <em data-none={!st.available || undefined}>{st.available ? `${st.available} ${st.available === 1 ? "number" : "numbers"}` : st.listed ? "Sold out" : "None listed"}</em>
                  </button>
                </li>
              );
            })}
          </ul>
          {list.length > 10 ? <button type="button" className="bz-more" onClick={() => setAllShops((v) => !v)}>{allShops ? "Show fewer" : `Show all ${list.length} shops`}</button> : null}
        </section>
      ) : null}

      <section className="bz-pass" aria-label="Your access">
        <div>
          <span>Your access</span>
          <b>{statePass ? "State pass active" : `${open} of ${zones.length} zones open`}</b>
          <p>{statePass ? "Every zone is open." : `Free ${FREE_RADIUS_KM} km around you.${home && hiddenCount ? ` ${hiddenCount} more shops wait under the mist.` : ""}`}</p>
        </div>
        <i className="bz-pass__bar" style={{ "--k": open / Math.max(1, zones.length) } as CSSProperties} aria-hidden="true" />
        {!statePass ? <button type="button" onClick={() => setPassOpen(true)}>State pass · ₹{DEMO_PASS_PRICE}/month</button> : null}
      </section>

      {openShop ? <ShopSheet shop={openShop} slot={slot} date={date} home={home} highlight={result?.exact.some((m) => m.shop.id === openShop.id) ? (q?.num ?? null) : null} onClose={() => setShopId(null)} /> : null}

      {zone ? (
        <Sheet title={`Zone ${zone.id}`} eyebrow="Locked zone" onClose={() => setZoneId(null)} testId="zone-sheet" green>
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
        <Sheet title="State pass" eyebrow="Every zone, for a month" onClose={() => setPassOpen(false)} testId="pass-sheet" green>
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
