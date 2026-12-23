import { useEffect, useRef, useState } from "react";
import { IconLock, IconMap, IconMessage, IconPhone, IconPin } from "../../components/icons";
import { usePremium } from "../store";
import { asksOf, findAsk, MAX_WAITING, sendAsk } from "../asks";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { themeOf } from "../storefront/themes";
import { AskBar } from "./AskBar";
import { ShopNumbers } from "./ShopNumbers";
import { CallSheet } from "./CallSheet";
import { availableIn, batchesFor } from "../availability";
import { directionsUrl, formatKm, distKm, type Pt } from "../geo";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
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
  const batches = batchesFor(shop, slot, date).map((b) => ({ b, none: !availableIn(b).length })).sort((x, y) => Number(x.none) - Number(y.none)).map((x) => x.b);
  const hanging = batches.flatMap((b) => {
    const free = availableIn(b);
    const n = highlight !== null && free.includes(highlight) ? highlight : free[0];
    return n === undefined ? [] : [{ hit: n === highlight, text: `${b.series} ${String(n).padStart(5, "0")}` }];
  }).sort((a, b) => Number(b.hit) - Number(a.hit)).map((h) => h.text);
  const [calling, setCalling] = useState(false);
  const [pick, setPick] = useState<{ id: string; series: string; n: number } | null>(null);
  const numbers = useRef<HTMLDivElement>(null);
  const { asks, role } = usePremium();
  const asked = asksOf(asks, shop.id, slot, date);
  const mayCall = asked.some((a) => a.reply === "yes");
  // A seller looking at their own shop sees it as customers do, but has nobody to ask.
  const canAsk = !(shop.own && role === "seller");
  // The question opens at the foot; keep the number it is about in view.
  useEffect(() => { if (pick) numbers.current?.querySelector('[aria-pressed="true"]')?.closest("li")?.scrollIntoView?.({ block: "nearest" }); }, [pick]);
  const batch = pick ? batches.find((b) => b.id === pick.id) : undefined;
  const ask = pick ? findAsk(asked, pick.series, pick.n) : undefined;
  const foot = pick && batch && (ask || availableIn(batch).includes(pick.n)) ? (
    <AskBar key={`${pick.id}-${pick.n}`} shopName={shop.name} series={pick.series} n={pick.n} ask={ask} reply={ask?.reply} full={asked.filter((a) => !a.reply).length >= MAX_WAITING}
      onSend={(want) => { haptic(HAPTIC_SOLD); sendAsk(shop, batch, pick.n, want); }} onCall={() => setCalling(true)} onClose={() => setPick(null)} />
  ) : null;
  return (
    <Sheet title={shop.name} eyebrow={`${SLOT_LABEL[slot]} · ${formatDrawDate(date, "short")}${shop.own ? " · your shop" : ""}${batches.length && batches.every((b) => availableIn(b).length === 0) ? " · out of stock" : ""}`} onClose={onClose} testId="shop-sheet" green foot={foot}>
      <div className="sf-stage" data-sky={skyAt(now)}>
        <StoreFront name={shop.name} theme={shop.theme} open soldOut={batches.length > 0 && !hanging.length} tickets={hanging} />
      </div>
      <ul className="shop-facts">
        <li className="shop-facts__private">
          <IconLock aria-hidden="true" /> <span>Phone numbers stay private</span>
        </li>
        <li>
          <IconPin aria-hidden="true" /> <span>{home ? `${formatKm(distKm(home, shop.loc))} away` : "Turn on location to see the distance"}</span>
        </li>
        <li className="shop-facts__muted">Stock updated {updated(shop.updatedMinutesAgo)}</li>
      </ul>
      {shop.own ? null : (
        <div className="shop-way">
          <div className="shop-way__two">
          <a className="btn btn--primary" href={directionsUrl(shop.loc)} target="_blank" rel="noopener noreferrer" data-testid="directions">
            <IconMap aria-hidden="true" /> Directions
          </a>
          {mayCall ? (
            <button type="button" className="btn is-open" onClick={() => setCalling(true)} data-testid="call-open"><IconPhone aria-hidden="true" /> Call seller</button>
          ) : (
            <button type="button" className="btn" disabled={!hanging.length} onClick={() => numbers.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })} data-testid="ask-seller"><IconMessage aria-hidden="true" /> Ask seller</button>
          )}
          </div>
          <p className="card__meta">Directions open in Google Maps. This demo shop is made up, so the route ends at a made-up spot.</p>
        </div>
      )}
      {calling ? <CallSheet name={shop.name} subtitle={`Lottery shop${home ? ` · ${formatKm(distKm(home, shop.loc))} away` : ""}`} onClose={() => setCalling(false)} /> : null}
      {batches.length === 0 ? (
        <p className="card__meta">No stock listed for this draw.</p>
      ) : (
        <div className="shop-numbers" ref={numbers}>
          {canAsk && hanging.length ? <p className="shop-numbers__say">Tap a number to ask the seller about it</p> : null}
          {batches.map((b) => <ShopNumbers key={b.id} batch={b} theme={themeOf(shop.theme).id} asks={asked} highlight={highlight} picked={pick?.id === b.id ? pick.n : null} onPick={canAsk ? (n) => { haptic(HAPTIC_TAP); setPick({ id: b.id, series: b.series, n }); } : undefined} />)}
        </div>
      )}
      <p className="card__meta">Tickets are bought at the shop. Dear Draw does not sell tickets.</p>
    </Sheet>
  );
}
