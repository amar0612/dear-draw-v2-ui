import type { ReactNode } from "react";
import { NavLink, Link } from "react-router";
import { IconCamera, IconHome, IconHourglass, IconLayers, IconLedger, IconStore } from "../icons";
import { useNow } from "../../hooks/useNow";
import { allHeld } from "../../premium/stock";
import { usePremium } from "../../premium/store";
import { BookArt, CallArt, HoldArt, HomeArt, ShopArt, StockArt, TicketPlusArt } from "./topArt";

const DESK = "/premium/seller";
const TICKETS = "/premium/tickets";
const HOLD = "/premium/on-hold";
const LEDGER = "/premium/shop-ledger";
interface Item { to: string; label: string; name?: string; art: ReactNode; badge?: number }

/**
 * Phone header on the seller's pages: the way home, then what a seller does
 * on this page. "On hold" joins it only while a ticket is on hold.
 */
export function SellerMenu({ path }: { path: string }) {
  const { calls, seller } = usePremium();
  const now = useNow(30_000).getTime();
  const waiting = (calls ?? []).filter((c) => c.shopId === "own").length;
  const held = allHeld(seller.batches, now).length;
  // The ledger is a quiet page, so its icons are plain lines.
  const fine = path.startsWith(LEDGER);
  const desk: Item = { to: DESK, label: "Desk", name: "Seller desk", art: fine ? <IconStore aria-hidden="true" /> : <ShopArt /> };
  const tickets: Item = { to: TICKETS, label: "Tickets", name: "Your tickets", art: fine ? <IconLayers aria-hidden="true" /> : <StockArt /> };
  const add: Item = { to: `${path.startsWith(TICKETS) ? TICKETS : DESK}?do=add`, label: "Add", name: "Add tickets", art: <TicketPlusArt /> };
  const ledger: Item = { to: LEDGER, label: "Ledger", name: "Shop ledger", art: <BookArt /> };
  const items: Item[] = fine
    ? [
        desk,
        tickets,
        { to: `${LEDGER}?do=receipt`, label: "Receipt", name: "Upload a receipt", art: <IconCamera aria-hidden="true" /> },
        { to: `${LEDGER}?do=credit`, label: "Credit", name: "Credit book", art: <IconLedger aria-hidden="true" /> }
      ]
    : path.startsWith(DESK)
      ? [tickets, add, { to: `${DESK}?do=calls`, label: "Calls", name: waiting ? `Calls, ${waiting} waiting` : "Calls", art: <CallArt />, badge: waiting }, ledger]
      : [desk, tickets, add, ledger];
  if (held) items.splice(path.startsWith(DESK) ? 1 : 2, 0, { to: HOLD, label: "On hold", name: `On hold, ${held} ${held === 1 ? "ticket" : "tickets"}`, art: fine ? <IconHourglass aria-hidden="true" /> : <HoldArt />, badge: held });
  return (
    <nav className="topbar__end topbar__end--seller" aria-label="Seller" data-full={items.length > 4 || undefined} data-fine={fine || undefined}>
      <Link to="/" className="top-link">{fine ? <IconHome aria-hidden="true" /> : <HomeArt />}<span>Home</span></Link>
      {items.map((i) => {
        const body = <>{i.art}<span>{i.label}</span>{i.badge ? <i>{i.badge}</i> : null}</>;
        return i.to.includes("?") ? <Link key={i.label} to={i.to} className="top-link" aria-label={i.name}>{body}</Link> : <NavLink key={i.label} to={i.to} className="top-link" aria-label={i.name}>{body}</NavLink>;
      })}
    </nav>
  );
}
