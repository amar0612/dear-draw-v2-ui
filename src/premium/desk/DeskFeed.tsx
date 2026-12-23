import { useMemo } from "react";
import { useNavigate } from "react-router";
import { ledgerFeed } from "../../seller/feed";
import { LedgerFeed } from "../../seller/LedgerFeed";
import { useBook } from "../../seller/useBook";

/** What just happened in the shop, running at the top of the desk. */
export function DeskFeed({ now }: { now: number }) {
  const go = useNavigate();
  const { ledger, seller, rows } = useBook(now);
  const items = useMemo(() => ledgerFeed(rows, ledger.bundles, seller.batches, ledger.credit, now, 20, ledger.history), [rows, ledger, seller.batches, now]);
  if (!items.length) return null;
  return <div className="desk-tape"><LedgerFeed items={items} now={now} rows={3} onOpen={() => void go("/premium/shop-ledger")} /></div>;
}
