import { IconPhone, IconPin } from "../../components/icons";
import { availableIn, batchesFor } from "../availability";
import { formatKm, distKm, type Pt } from "../geo";
import { SLOT_LABEL, type DrawSlot } from "../receipt";
import { ranges } from "../useWorld";
import type { Shop } from "../world";
import { Sheet } from "./Sheet";

function updated(min: number): string {
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  return `${Math.floor(min / 60)} h ago`;
}

export function ShopSheet({ shop, slot, date, home, highlight, onClose }: { shop: Shop; slot: DrawSlot; date: string; home: Pt | null; highlight: number | null; onClose: () => void }) {
  const batches = batchesFor(shop, slot, date);
  return (
    <Sheet title={shop.name} eyebrow={`${SLOT_LABEL[slot]} · ${date}${shop.own ? " · your shop" : ""}${batches.length && batches.every((b) => availableIn(b).length === 0) ? " · out of stock" : ""}`} onClose={onClose} testId="shop-sheet">
      <ul className="shop-facts">
        <li>
          <IconPhone aria-hidden="true" /> <span>{shop.phone}</span>
        </li>
        <li>
          <IconPin aria-hidden="true" /> <span>{home ? `${formatKm(distKm(home, shop.loc))} away` : "Turn on location to see the distance"}</span>
        </li>
        <li className="shop-facts__muted">Stock updated {updated(shop.updatedMinutesAgo)}</li>
      </ul>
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
                    {avail.length} of {b.to - b.from + 1} numbers · {b.perNumber} series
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
