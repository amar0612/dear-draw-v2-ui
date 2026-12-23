import { formatRupees } from "../../ledger/domain";
import { readPurchase, type PurchaseText } from "../purchase";

/** Who the tickets came from, what one cost and how it was paid. The Shop ledger is worked out from this. */
export function PurchaseBox({ value, onChange, tickets }: { value: PurchaseText; onChange: (v: PurchaseText) => void; tickets: number }) {
  const bought = readPurchase(value);
  const set = (p: Partial<PurchaseText>) => onChange({ ...value, ...p });
  return (
    <fieldset className="buybox" data-testid="buybox">
      <legend>Bought from</legend>
      <label>Agency<input className="input" value={value.supplier} maxLength={40} autoComplete="off" onChange={(e) => set({ supplier: e.target.value })} data-testid="buy-agency" /></label>
      <label>Price of one ticket<span><i aria-hidden="true">₹</i><input className="input" inputMode="decimal" autoComplete="off" placeholder="6.62" value={value.price} onChange={(e) => set({ price: e.target.value.replace(/[^\d.]/g, "") })} data-testid="buy-price" /></span></label>
      <div role="group" aria-label="How you paid the agency">
        <button type="button" aria-pressed={value.paid === "now"} onClick={() => set({ paid: "now" })}>Paid cash</button>
        <button type="button" aria-pressed={value.paid === "credit"} onClick={() => set({ paid: "credit" })}>On credit</button>
      </div>
      <p role={typeof bought === "string" ? "alert" : undefined}>{typeof bought === "string" ? bought : bought?.price ? `${tickets.toLocaleString("en-IN")} ${tickets === 1 ? "ticket" : "tickets"} = ${formatRupees(tickets * bought.price)}` : "Your ledger works out your profit from this price."}</p>
    </fieldset>
  );
}
