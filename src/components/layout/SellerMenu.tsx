import type { ReactNode } from "react";
import { NavLink, Link, useSearchParams } from "react-router";
import { IconChart, IconExport, IconGauge, IconHistory, IconHome } from "../icons";
import { useNow } from "../../hooks/useNow";
import { allHeld } from "../../premium/stock";
import { usePremium } from "../../premium/store";
import { BookArt, CallArt, HoldArt, HomeArt, ShopArt, StockArt, TicketPlusArt } from "./topArt";

const DESK = "/premium/seller";
const TICKETS = "/premium/tickets";
const HOLD = "/premium/on-hold";
const LEDGER = "/premium/shop-ledger";
interface Item { to: string; end?: boolean; label: string; name?: string; art: ReactNode; badge?: number }

/**
 * Phone header on the seller's pages: the way home, then what a seller does
 * on this page. "On hold" joins it only while a ticket is on hold.
 */
export function SellerMenu({ path }: { path: string }) {
  const { calls, seller } = usePremium();
  const now = useNow(30_000).getTime();
  const waiting = (calls ?? []).filter((c) => c.shopId === "own").length;
  const held = allHeld(seller.batches, now).length;
  const [params] = useSearchParams();
  // The ledger has its own tools here: nothing is added in it, so nothing leads to adding.
  const fine = path.startsWith(LEDGER);
  const desk: Item = { to: DESK, label: "Desk", name: "Seller desk", art: <ShopArt /> };
  const tickets: Item = { to: TICKETS, label: "Tickets", name: "Your tickets", art: <StockArt /> };
  const add: Item = { to: `${DESK}?do=add`, label: "Add", name: "Add tickets", art: <TicketPlusArt /> };
  const ledger: Item = { to: LEDGER, label: "Ledger", name: "Shop ledger", art: <BookArt /> };
  const kept = new URLSearchParams([...params].filter(([k]) => k === "p" || k === "d")).toString();
  const keep = kept ? `?${kept}` : "";
  const items: Item[] = fine
    ? [
        { to: `${LEDGER}${keep}`, end: true, label: "Overview", art: <IconGauge aria-hidden="true" /> },
        { to: `${LEDGER}/analysis${keep}`, label: "Analysis", art: <IconChart aria-hidden="true" /> },
        { to: `${LEDGER}/export${keep}`, label: "Export", art: <IconExport aria-hidden="true" /> },
        { to: `${LEDGER}/edits${keep}`, label: "Edits", art: <IconHistory aria-hidden="true" /> }
      ]
    : path.startsWith(DESK)
      ? [tickets, add, { to: `${DESK}?do=calls`, label: "Calls", name: waiting ? `Calls, ${waiting} waiting` : "Calls", art: <CallArt />, badge: waiting }, ledger]
      : [desk, tickets, add, ledger];
  if (held && !fine) items.splice(path.startsWith(DESK) ? 1 : 2, 0, { to: HOLD, label: "On hold", name: `On hold, ${held} ${held === 1 ? "ticket" : "tickets"}`, art: <HoldArt />, badge: held });
  return (
    <nav className="topbar__end topbar__end--seller" aria-label={fine ? "Ledger tools" : "Seller"} data-full={fine || items.length > 4 || undefined} data-fine={fine || undefined}>
      <Link to="/" className="top-link">{fine ? <IconHome aria-hidden="true" /> : <HomeArt />}<span>Home</span></Link>
      {items.map((i) => {
        const body = <>{i.art}<span>{i.label}</span>{i.badge ? <i>{i.badge}</i> : null}</>;
        return i.to.includes("?do=") ? <Link key={i.label} to={i.to} className="top-link" aria-label={i.name}>{body}</Link> : <NavLink key={i.label} to={i.to} end={i.end ?? false} className="top-link" aria-label={i.name}>{body}</NavLink>;
      })}
    </nav>
  );
}
