import type { ReactNode } from "react";
import { Link } from "react-router";
import { usePremium } from "../../premium/store";
import { BookArt, CallArt, CreditArt, HomeArt, ReceiptIconArt, SellArt, ShopArt, StockArt, TicketPlusArt } from "./topArt";

const DESK = "/premium/seller";
const LEDGER = "/premium/shop-ledger";
interface Item { to: string; label: string; name?: string; art: ReactNode; badge?: number }

/** Phone header on the seller's pages: the way home, then what a seller does on this page. */
export function SellerMenu({ path }: { path: string }) {
  const calls = (usePremium().calls ?? []).filter((c) => c.shopId === "own").length;
  const items: Item[] = path.startsWith(LEDGER)
    ? [
        { to: DESK, label: "Desk", name: "Seller desk", art: <ShopArt /> },
        { to: `${LEDGER}?do=receipt`, label: "Receipt", name: "Upload a receipt", art: <ReceiptIconArt /> },
        { to: `${LEDGER}?do=stock`, label: "Stock", name: "Your stock", art: <StockArt /> },
        { to: `${LEDGER}?do=credit`, label: "Credit", name: "Credit book", art: <CreditArt /> }
      ]
    : [
        { to: `${DESK}?do=add`, label: "Add", name: "Add tickets", art: <TicketPlusArt /> },
        { to: `${DESK}?do=sell`, label: "Sell", name: "Sell a number", art: <SellArt /> },
        { to: `${DESK}?do=calls`, label: "Calls", name: calls ? `Calls, ${calls} waiting` : "Calls", art: <CallArt />, badge: calls },
        { to: LEDGER, label: "Ledger", name: "Shop ledger", art: <BookArt /> }
      ];
  return (
    <nav className="topbar__end topbar__end--seller" aria-label="Seller">
      <Link to="/" className="top-link"><HomeArt /><span>Home</span></Link>
      {items.map((i) => (
        <Link key={i.label} to={i.to} className="top-link" aria-label={i.name}>{i.art}<span>{i.label}</span>{i.badge ? <i>{i.badge}</i> : null}</Link>
      ))}
    </nav>
  );
}
