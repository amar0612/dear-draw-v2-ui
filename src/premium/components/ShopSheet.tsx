import { useState } from "react";
import { IconLock, IconMap, IconPhone, IconPin } from "../../components/icons";
import { CALLS_ON, requestCallBack, usePremium } from "../store";
import { CallSheet } from "./CallSheet";
import { availableIn, batchesFor } from "../availability";
import { directionsUrl, formatKm, distKm, type Pt } from "../geo";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import { ranges } from "../useWorld";
import type { Shop } from "../world";
import { formatDrawDate } from "../../domain/time";
import { useNow } from "../../hooks/useNow";
import { StoreFront } from "../storefront/StoreFront";
import { skyAt } from "../storefront/sky";
import { Sheet } from "./Sheet";

function updated(min: number): string {
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  return `${Math.floor(min / 60)} h ago`;
}

export function ShopSheet({ shop, slot, date, home, highlight, onClose }: { shop: Shop; slot: DrawSlot; date: string; home: Pt | null; highlight: number | null; onClose: () => void }) {
  const now = useNow(60_000).getTime();
  const batches = batchesFor(shop, slot, date);
  const hanging = batches.flatMap((b) => {
    const free = availableIn(b);
    const n = highlight !== null && free.includes(highlight) ? highlight : free[0];
    return n === undefined ? [] : [{ hit: n === highlight, text: `${b.series} ${String(n).padStart(5, "0")}` }];
  }).sort((a, b) => Number(b.hit) - Number(a.hit)).map((h) => h.text);
  const [calling, setCalling] = useState(false);
  const { calls } = usePremium();
  const asked = (calls ?? []).some((c) => c.shopId === shop.id);
  return (
    <Sheet title={shop.name} eyebrow={`${SLOT_LABEL[slot]} · ${formatDrawDate(date, "short")}${shop.own ? " · your shop" : ""}${batches.length && batches.every((b) => availableIn(b).length === 0) ? " · out of stock" : ""}`} onClose={onClose} testId="shop-sheet" green>
      <div className="sf-stage" data-sky={skyAt(now)}>
        <StoreFront name={shop.name} theme={shop.theme} open soldOut={batches.length > 0 && !hanging.length} tickets={hanging} />
      </div>
      <ul className="shop-facts">
        <li className="shop-facts__private">
          <IconLock aria-hidden="true" /> <span>Phone number kept private{CALLS_ON ? ". Calls go through Dear Draw." : "."}</span>
        </li>
        <li>
          <IconPin aria-hidden="true" /> <span>{home ? `${formatKm(distKm(home, shop.loc))} away` : "Turn on location to see the distance"}</span>
        </li>
        <li className="shop-facts__muted">Stock updated {updated(shop.updatedMinutesAgo)}</li>
      </ul>
      {shop.own ? null : (
        <div className="shop-way">
          <a className="btn btn--primary" href={directionsUrl(shop.loc)} target="_blank" rel="noopener noreferrer" data-testid="directions">
            <IconMap aria-hidden="true" /> Directions
          </a>
          <p className="card__meta">Opens Google Maps. This demo shop is made up, so the route ends at a made-up spot.</p>
        </div>
      )}
      {CALLS_ON ? <><div className="call-actions">
        <button type="button" className="btn btn--primary" onClick={() => setCalling(true)} data-testid="call-shop">
          <IconPhone aria-hidden="true" /> Call in app
        </button>
        <button type="button" className="btn" disabled={asked} onClick={() => requestCallBack(shop.id, shop.name)} data-testid="call-back">
          {asked ? "Call-back requested" : "Ask them to call me"}
        </button>
      </div>
      {asked ? <p className="card__meta" role="status">{shop.name} will call you back in the app. Your number is not shared.</p> : null}</> : null}
      {calling ? <CallSheet name={shop.name} subtitle={`Lottery shop${home ? ` · ${formatKm(distKm(home, shop.loc))} away` : ""}`} onClose={() => setCalling(false)} /> : null}
      {batches.length === 0 ? (
        <p className="card__meta">No stock listed for this draw.</p>
      ) : (
        <div className="shop-stock">
          {batches.map((b) => {
            const avail = availableIn(b);
            const sold = [...b.sold].sort((x, y) => x - y);
            const has = highlight !== null && avail.includes(highlight);
            return (
              <section key={b.id} className={`shop-stock__batch${has ? " is-hit" : ""}`}>
                <header>
                  <span className="ticket-series">{b.series}</span>
                  <span className="shop-stock__code">{b.code}</span>
                  <span className="shop-stock__meta">
                    {avail.length} of {b.to - b.from + 1} numbers · {b.perNumber} of each
                  </span>
                </header>
                <p className="shop-stock__label">Available</p>
                <p className="shop-stock__nums">{avail.length ? ranges(avail).join(", ") : "None left"}</p>
                {sold.length ? (
                  <>
                    <p className="shop-stock__label">Sold out</p>
                    <p className="shop-stock__nums is-sold">{ranges(sold).join(", ")}</p>
                  </>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
      <p className="card__meta">Tickets are bought at the shop. Dear Draw does not sell tickets.</p>
    </Sheet>
  );
}
