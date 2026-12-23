import { useRef, useState } from "react";
import { Link } from "react-router";
import { availableIn } from "../availability";
import { Sheet } from "../components/Sheet";
import type { StockBatch } from "../receipt";
import type { SellerProfile } from "../store";
import { skyAt } from "./sky";
import { Scene, StoreFront } from "./StoreFront";
import { THEMES, canWear, ownTheme, themeOf } from "./themes";

/** Chooses how the shop looks to customers: tap a look to see it, then put it on the shop. */
export function ThemeSheet({ seller, now, tickets, onPick, onClose }: { seller: SellerProfile; now: number; tickets: StockBatch[]; onPick: (id: string) => void; onClose: () => void }) {
  const current = ownTheme(seller.theme);
  const [shown, setShown] = useState(current.id);
  const [saved, setSaved] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const look = themeOf(shown);
  const hanging = tickets.flatMap((b) => { const n = availableIn(b)[0]; return n === undefined ? [] : [`${b.series} ${String(n).padStart(5, "0")}`]; });
  const pick = (id: string) => {
    setShown(id);
    setSaved(false);
    stage.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  };
  return (
    <Sheet title="Store front theme" eyebrow="Tap a look to see it" onClose={onClose} testId="theme-sheet">
      <div className="sf-stage" data-sky={skyAt(now)} ref={stage}><StoreFront key={look.id} name={seller.name.trim()} theme={look.id} open soldOut={false} tickets={hanging} empty="Your tickets hang here" /></div>
      <p className="themes-now" role="status">
        <b>{look.name}</b>
        {look.id === current.id ? (saved ? "Done. Customers see this when they open your shop." : "Customers see this when they open your shop.") : `Not on your shop yet. Customers see ${current.name}.`}
      </p>
      <div className="themes-do">
        {look.id !== current.id && canWear(look) ? <button type="button" className="btn btn--primary" onClick={() => { onPick(look.id); setSaved(true); }} data-testid="use-theme">Use {look.name} on my shop</button> : null}
        {look.id === current.id && seller.sharing && seller.loc ? <Link className="btn btn--primary" to="/premium/explore?shop=own">See it as a customer</Link> : null}
        {look.id === current.id && !(seller.sharing && seller.loc) ? <p>{seller.loc ? "Go live to show it on the map." : "Set your location and go live to show it on the map."}</p> : null}
      </div>
      <ul className="themes">
        {THEMES.map((t) => (
          <li key={t.id}>
            <button type="button" className="theme" aria-pressed={t.id === shown} onClick={() => pick(t.id)}>
              <span className="theme__art" data-theme={t.id} aria-hidden="true"><Scene theme={t.id} /></span>
              <b>{t.name}</b>
              <small>{t.id === current.id ? "In use" : canWear(t) ? (t.playProduct === null ? "Free" : "Free for now") : "Premium"}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="themes-note">Every look is free for now. Later, some will be sold on Google Play.</p>
    </Sheet>
  );
}
