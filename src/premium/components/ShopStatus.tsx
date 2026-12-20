import type { SellerProfile } from "../store";

export function ShopStatus({
  sharing,
  outOfStock,
  hasUpcoming,
  openNumbers,
  note,
  onChange
}: {
  sharing: boolean;
  outOfStock: boolean;
  hasUpcoming: boolean;
  openNumbers: number;
  note: string | null;
  onChange: (patch: Partial<SellerProfile>) => void;
}) {
  const allSold = hasUpcoming && openNumbers === 0;
  return (
    <section className="card hud" id="desk-sec-status" data-jump aria-labelledby="status-title" data-testid="shop-status">
      <p className="hud-label">Visibility</p>
      <div className="card__head">
        <h2 className="card__title" id="status-title">Shop status</h2>
        <span className="card__meta" role="status">
          {sharing ? (outOfStock || allSold ? "Live · out of stock" : "Live · customers nearby can see you") : "Offline · hidden from customers"}
        </span>
      </div>
      <p className="sec-hint">Go live so customers nearby can find your shop, or show it as out of stock.</p>
      <div className="chips" role="group" aria-label="Shop status">
        <button type="button" className="chip status-btn status-btn--live" aria-pressed={sharing} onClick={() => onChange({ sharing: true })}>
          {sharing ? "Live now" : "Go live"}
        </button>
        <button type="button" className="chip status-btn status-btn--off" aria-pressed={!sharing} onClick={() => onChange({ sharing: false })}>
          {sharing ? "Go offline" : "Offline now"}
        </button>
        <button type="button" className="chip status-btn status-btn--oos" aria-pressed={outOfStock || allSold} disabled={allSold} onClick={() => onChange({ outOfStock: !outOfStock })}>
          Out of stock
        </button>
      </div>
      {allSold ? (
        <p className="card__meta">Every number for your upcoming draws is sold, so your shop shows as out of stock until you add more.</p>
      ) : outOfStock ? (
        <p className="card__meta">Customers see your shop as out of stock. Tap Out of stock again when you have tickets.</p>
      ) : null}
      {note ? <p className="field__error" role="status">{note}</p> : null}
    </section>
  );
}
