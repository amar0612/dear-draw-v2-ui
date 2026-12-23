import { useRef, useState } from "react";
import { availableIn } from "../availability";
import { Sheet } from "../components/Sheet";
import type { StockBatch } from "../receipt";
import type { SellerProfile } from "../store";
import { skyAt } from "./sky";
import { Scene, StoreFront } from "./StoreFront";
import { THEMES, ownTheme, themeOf } from "./themes";

/** Chooses how the shop looks to customers. Basic is free; premium themes can be tried on until Google Play sales open. */
export function ThemeSheet({ seller, now, tickets, onPick, onClose }: { seller: SellerProfile; now: number; tickets: StockBatch[]; onPick: (id: string) => void; onClose: () => void }) {
  const current = ownTheme(seller.theme);
  const [shown, setShown] = useState(current.id);
  const stage = useRef<HTMLDivElement>(null);
  const look = themeOf(shown);
  const hanging = tickets.flatMap((b) => { const n = availableIn(b)[0]; return n === undefined ? [] : [`${b.series} ${String(n).padStart(5, "0")}`]; });
  const pick = (id: string) => {
    setShown(id);
    if (themeOf(id).playProduct === null) onPick(id);
    stage.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  };
  return (
    <Sheet title="Store front theme" eyebrow="Tap a look to try it on your shop" onClose={onClose} testId="theme-sheet">
      <div className="sf-stage" data-sky={skyAt(now)} ref={stage}><StoreFront key={look.id} name={seller.name.trim()} theme={look.id} open soldOut={false} tickets={hanging} empty="Your tickets hang here" /></div>
      <p className="themes-now" role="status">
        <b>{look.name}</b>
        {look.id === current.id ? "Customers see this on your shop." : `Only you can see this. Customers still see ${current.name}.`}
      </p>
      <ul className="themes">
        {THEMES.map((t) => (
          <li key={t.id}>
            <button type="button" className="theme" aria-pressed={t.id === shown} onClick={() => pick(t.id)}>
              <span className="theme__art" data-theme={t.id} aria-hidden="true"><Scene theme={t.id} /></span>
              <b>{t.name}</b>
              <small>{t.id === current.id ? "In use" : t.playProduct === null ? "Free" : "Premium"}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="themes-note">Premium looks will be sold on Google Play. Nothing is for sale yet.</p>
    </Sheet>
  );
}
