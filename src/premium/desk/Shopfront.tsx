import { account } from "../../account/client";
import { isChecked } from "../check/practice";
import { availableIn } from "../availability";
import type { StockBatch } from "../receipt";
import type { SellerProfile } from "../store";
import { RenameButton } from "./ShopName";
import { formatDrawDate } from "../../domain/time";
import { istDate } from "../draws";
import { closeShop, goLive } from "../shopOpen";
import { istHour, skyAt } from "../storefront/sky";
import { StoreFront } from "../storefront/StoreFront";
import { ownTheme } from "../storefront/themes";

const greeting = (h: number) => (h < 4 || h >= 17 ? "Good evening" : h < 12 ? "Good morning" : "Good afternoon");
const pad = (n: number) => String(n).padStart(5, "0");

/** Top of the seller desk: the seller's own shop. The shutter follows the live switch, and real stock hangs on the line. */
export function Shopfront({ seller, now, upcoming, openNumbers, onRename, onThemes, onChange }: { seller: SellerProfile; now: number; upcoming: StockBatch[]; openNumbers: number; onRename: () => void; onThemes: () => void; onChange: (patch: Partial<SellerProfile>) => void }) {
  const { sharing, loc } = seller;
  const h = istHour(now);
  const name = seller.name.trim();
  const allSold = upcoming.length > 0 && openNumbers === 0;
  const out = !!seller.outOfStock || allSold;
  const hanging = upcoming.flatMap((b) => { const n = availableIn(b)[0]; return n === undefined ? [] : [`${b.series} ${pad(n)}`]; }).slice(0, 3);
  const state = !sharing ? "Offline · hidden from customers" : out ? "Live · out of stock" : !loc ? "Live · set your location so customers can find you" : !isChecked(seller) && account()?.practice !== false ? "Live · hidden until your shop is checked" : !upcoming.length ? "Live · add tickets for customers to find" : "Live · customers nearby can see you";
  return (
    <section className={`shopfront${sharing ? " is-open" : ""}`} data-sky={skyAt(now)} data-testid="shop-status" aria-labelledby="desk-title">
      <header>
        <p>Seller desk · {formatDrawDate(istDate(now), "short")}</p>
        <h1 id="desk-title">{greeting(h)}{name ? "," : ""} {name || "and welcome"}{name ? <RenameButton seller={seller} onClick={onRename} /> : null}</h1>
        {seller.nameRequest?.status === "waiting" ? <p className="shopfront__wait">New name “{seller.nameRequest.name}” is waiting for the admin</p> : seller.nameRequest ? <p className="shopfront__wait">The admin declined “{seller.nameRequest.name}”{seller.nameRequest.reason ? `: ${seller.nameRequest.reason}` : ""}</p> : null}
      </header>
      <StoreFront name={name} theme={ownTheme(seller.theme).id} open={sharing} soldOut={out} tickets={hanging} empty="Your tickets hang here" />
      <div className="shopfront__control">
        <p role="status" className="shopfront__state"><i aria-hidden="true" />{state}</p>
        <div role="group" aria-label="Shop status">
          <button type="button" className="shop-switch" onClick={() => sharing ? closeShop() : goLive()}>{sharing ? "Go offline" : "Go live"}</button>
          <button type="button" className="shop-switch shop-switch--soft" aria-pressed={out} disabled={allSold} onClick={() => onChange({ outOfStock: !seller.outOfStock })}>Out of stock</button>
        </div>
        {allSold ? <p>Every number for your next draws is sold or on hold. Add more to show as in stock.</p> : seller.outOfStock ? <p>Tap Out of stock again when you have tickets.</p> : null}
        {!sharing ? <p>{seller.closedNote ?? "Your shop stays closed until you tap Go live."}</p> : null}
        <button type="button" className="shopfront__themes" onClick={onThemes} data-testid="open-themes">Store front theme</button>
      </div>
    </section>
  );
}
