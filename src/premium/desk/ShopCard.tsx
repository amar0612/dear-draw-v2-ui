import { useState } from "react";
import { IconPin, IconShieldCheck } from "../../components/icons";
import { PlaceName, PlacePicker } from "../components/PlacePicker";
import { Link } from "react-router";
import type { SellerProfile } from "../store";
import { RenameButton } from "./ShopName";

/** The seller's shop as a registration card: name, phone, and where it stands. */
export function ShopCard({ seller, picking, onPicking, onName, onChange, onCheck, checked }: { seller: SellerProfile; picking: boolean; onPicking: (open: boolean) => void; onName: () => void; onChange: (patch: Partial<SellerProfile>) => void; onCheck: () => void; checked: boolean }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <section className="shopcard paper" id="desk-sec-shop" data-jump aria-labelledby="shop-title">
      <h2 id="shop-title">Your shop</h2>
      <div className="shopcard__form">
        <div className="field">
          <span className="field__label">Shop name</span>
          {seller.name.trim() ? (
            <p className="shopcard__name"><strong>{seller.name}</strong><RenameButton seller={seller} onClick={onName} /></p>
          ) : <button type="button" className="btn btn--primary" onClick={onName}>Name your shop</button>}
          <small>{seller.nameRequest?.status === "waiting" ? `“${seller.nameRequest.name}” is waiting for the admin.` : "The admin approves any change of name."}</small>
        </div>
        <label className="field">
          <span className="field__label">Shop phone</span>
          <input className="input" inputMode="tel" maxLength={15} placeholder="Your shop number" value={seller.phone} onChange={(e) => onChange({ phone: e.target.value.replace(/[^\d +]/g, "") })} />
          <small>Customers never see this number.</small>
        </label>
      </div>
      <div className="shopcard__place">
        <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="320" height="120" fill="#e4ebcf" />
          <path d="M-5 100 C60 70 90 110 150 84 S260 60 330 88 V130 H-5Z" fill="#a9d6e8" />
          <g stroke="#fffdf4" strokeWidth="9" fill="none"><path d="M-5 38 H330 M70 -5 V80 M160 -5 V84 M250 -5 V70 M-5 74 L160 60 L330 20" /></g>
          <g fill="#d9b98a"><path d="M14 8 h42 v20 h-42z M84 8 h30 v20 h-30z M122 8 h26 v20 h-26z M176 8 h58 v20 h-58z M266 8 h40 v14 h-40z M14 48 h42 v12 h-42z M84 48 h60 v8 h-60z M176 48 h30 v6 h-30z" /></g>
          <g className="shopcard__pin" opacity={seller.loc ? 1 : 0.35}><path d="M160 74 C156 62 140 56 140 41 A20 20 0 0 1 180 41 C180 56 164 62 160 74Z" fill="#c3291d" stroke="#fff" strokeWidth="3" /><path d="M150 48 V38 H170 V48Z M148 38 L151 31 H169 L172 38Z" fill="#fff" /></g>
        </svg>
        <p><IconPin aria-hidden="true" /> {seller.loc ? <strong><PlaceName at={seller.loc} /></strong> : "Not on the map yet"}</p>
        {checked ? <p className="shopcard__checked"><IconShieldCheck aria-hidden="true" /> Shop checked. Moving it needs a new check.</p> : <button type="button" className="btn" onClick={onCheck}>Shop check</button>}
        <button type="button" className="btn btn--primary" onClick={() => onPicking(true)} data-testid="pick-location">{seller.loc ? "Move my shop" : "Open the map"}</button>
        <p className="shopcard__note" role="status">{note}</p>
      </div>
      <Link to="/premium/explore" className="btn">See my shop as a customer</Link>
      {picking ? (
        <PlacePicker start={seller.loc} name={seller.name.trim()} onClose={() => onPicking(false)} onSave={(loc) => { onChange({ loc }); setNote("Your shop is on the map."); onPicking(false); }} />
      ) : null}
    </section>
  );
}
