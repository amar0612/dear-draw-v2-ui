import { IconChevronDown } from "../components/icons";
import { formatDrawDate } from "../domain/time";
import { formatRupees } from "../ledger/domain";
import { SLOT_LABEL, type StockBatch } from "../premium/receipt";
import type { Bundle } from "./domain";
import { buyers, rangeText } from "./sales";

/** Who bought the tickets sold in this period. */
export function BuyersSection({ batches, bundles, first, last, period }: { batches: StockBatch[]; bundles: Bundle[]; first: string; last: string; period: string }) {
  const list = buyers(batches, first, last, bundles);
  return (
    <section className="bank bank-buyers" aria-labelledby="buyers-title" data-testid="buyers">
      <h2 id="buyers-title">Who bought</h2>
      {list.length ? (
        <ul>
          {list.map((c) => (
            <li key={c.unknown ? "?" : c.name}>
              <details>
                <summary>
                  <i className="bank-ring" aria-hidden="true">{c.unknown ? "?" : c.name.charAt(0).toUpperCase()}</i>
                  <span><b>{c.name}</b><small>{c.tickets.toLocaleString("en-IN")} {c.tickets === 1 ? "ticket" : "tickets"}</small></span>
                  <strong>{formatRupees(c.amount)}</strong>
                  <IconChevronDown aria-hidden="true" />
                </summary>
                <ul>
                  {c.lines.map((l) => (
                    <li key={l.key}>
                      <b>{l.series} {rangeText(l.nums)}</b>
                      <span>{SLOT_LABEL[l.slot]} · {formatDrawDate(l.date, "short")} · {l.tickets} {l.tickets === 1 ? "ticket" : "tickets"} · {formatRupees(l.amount)}{l.credit ? <em>On credit</em> : null}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      ) : <p className="bank__none">No tickets marked sold for this {period}.</p>}
      <p className="bank__small">From the numbers you mark sold on your Tickets page. Sold without a name shows as Unknown customer.</p>
    </section>
  );
}
