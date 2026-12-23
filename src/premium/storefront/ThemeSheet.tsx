import { availableIn } from "../availability";
import { Sheet } from "../components/Sheet";
import type { StockBatch } from "../receipt";
import type { SellerProfile } from "../store";
import { skyAt } from "./sky";
import { StoreFront } from "./StoreFront";
import { THEMES, themeOf } from "./themes";

const MiniShop = () => <svg viewBox="0 0 92 64" aria-hidden="true"><path d="M14 26h64v32H14z" fill="#8a5230" /><path d="M20 30h52v22H20z" fill="#ffe0a0" /><path d="M10 58h72v4H10z" fill="#5d544b" /><path d="M16 4h60v12H16z" fill="#6d1826" stroke="#d9ab4e" strokeWidth="2" /><path d="M10 17h72v8a6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0 6 6 0 0 1-12 0z" fill="#cf5c42" /><path d="M22 17h12v8a6 6 0 0 1-12 0zM46 17h12v8a6 6 0 0 1-12 0zM70 17h12v8a6 6 0 0 1-12 0z" fill="#fbeecb" /></svg>;
const GiftShop = () => <svg viewBox="0 0 92 64" aria-hidden="true"><path d="M16 26h60v34H16z" fill="none" stroke="#ebcd8a" strokeWidth="2.500" strokeDasharray="5 4" /><path d="M10 12h72l4 14H6z" fill="none" stroke="#ebcd8a" strokeWidth="2.500" strokeDasharray="5 4" /><path d="M46 32l3.500 7 7.500 1-5.500 5.500 1.300 7.500-6.800-3.500-6.800 3.500 1.300-7.500L35 40l7.500-1z" fill="#ffd05c" /></svg>;

/** Chooses how the shop looks to customers. Basic is free; premium themes will be sold through Google Play. */
export function ThemeSheet({ seller, now, tickets, onPick, onClose }: { seller: SellerProfile; now: number; tickets: StockBatch[]; onPick: (id: string) => void; onClose: () => void }) {
  const current = themeOf(seller.theme);
  const hanging = tickets.flatMap((b) => { const n = availableIn(b)[0]; return n === undefined ? [] : [`${b.series} ${String(n).padStart(5, "0")}`]; });
  return (
    <Sheet title="Store front theme" eyebrow="What customers see when they tap your shop" onClose={onClose} testId="theme-sheet">
      <div className="sf-stage" data-sky={skyAt(now)}><StoreFront name={seller.name.trim()} theme={current.id} open soldOut={false} tickets={hanging} empty="Your tickets hang here" /></div>
      <ul className="themes">
        {THEMES.map((t) => (
          <li key={t.id}><button type="button" className="theme" aria-pressed={t.id === current.id} onClick={() => onPick(t.id)}><MiniShop /><b>{t.name}</b><small>{t.about}</small>{t.id === current.id ? <em>In use</em> : null}</button></li>
        ))}
        <li><div className="theme theme--soon"><GiftShop /><b>Premium</b><small>New looks are coming</small></div></li>
      </ul>
      <p className="themes-note">You will be able to buy premium themes with Google Play. Nothing is for sale yet.</p>
    </Sheet>
  );
}
