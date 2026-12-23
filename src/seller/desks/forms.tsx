import { useState, type FormEvent, type ReactNode } from "react";
import { DEFAULT_PRICE, formatRupees, round2 } from "../../ledger/domain";
import { plural } from "../book";
import { ticketsIn, type Bundle } from "../domain";
import { useGuard, type SaleOf } from "./view";

/** The forms a change is typed in. They only hand it over; the guard asks before anything happens. */

const money = (raw: string): number | null => {
  const n = Number(raw.replace(/[,₹\s]/g, ""));
  return raw.trim() && Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? round2(n) : null;
};
/** A ticket sells at the usual price unless another is typed. */
const sellAt = (raw: string) => (raw.trim() ? money(raw) : DEFAULT_PRICE);
function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={`field${wide ? " sl-wide" : ""}`}><span className="field__label">{label}</span>{children}</label>;
}
function Money({ value, onChange, placeholder, testId }: { value: string; onChange: (v: string) => void; placeholder?: string; testId?: string }) {
  return <input className="input" inputMode="decimal" autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} data-testid={testId} />;
}
function Pay({ credit, cash, onChange }: { credit: boolean; cash: string; onChange: (credit: boolean) => void }) {
  return (
    <div className="bank-seg sl-wide" role="group" aria-label="Payment">
      <button type="button" className="chip" aria-pressed={!credit} onClick={() => onChange(false)}>{cash}</button>
      <button type="button" className="chip" aria-pressed={credit} onClick={() => onChange(true)}>On credit</button>
    </div>
  );
}
const Wrong = ({ msg }: { msg: string | null }) => (msg ? <p className="field__error" role="alert">{msg}</p> : null);

export function PurchaseForm({ b, onDone }: { b: Bundle; onDone?: () => void }) {
  const guard = useGuard();
  const [supplier, setSupplier] = useState(b.supplier);
  const [buy, setBuy] = useState(b.buyPrice ? String(b.buyPrice) : "");
  const [sell, setSell] = useState(String(b.sellPrice));
  const [credit, setCredit] = useState(b.paid === "credit");
  const [msg, setMsg] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const name = supplier.replace(/\s+/g, " ").trim().slice(0, 40);
    const [bp, sp] = [money(buy), sellAt(sell)];
    if (!name) return setMsg("Type the agency's name.");
    if (bp === null || sp === null) return setMsg("Type both prices, for one ticket.");
    setMsg(null);
    guard({ kind: "purchase", bundle: b.id, supplier: name, buyPrice: bp, sellPrice: sp, paid: credit ? "credit" : "now" }, onDone);
  };
  return (
    <form className="sl-form" onSubmit={save} noValidate>
      <h3 className="sl-sub">Bought from</h3>
      <div className="sl-form__grid">
        <Field label="Agency" wide><input className="input" value={supplier} maxLength={40} onChange={(e) => setSupplier(e.target.value)} data-testid="ed-agency" /></Field>
        <Field label="You paid, for one ₹"><Money value={buy} onChange={setBuy} placeholder="6.62" testId="ed-buy" /></Field>
        <Field label="You sell, for one ₹"><Money value={sell} onChange={setSell} placeholder={String(DEFAULT_PRICE)} testId="ed-sell" /></Field>
        <Pay credit={credit} cash="Paid cash" onChange={setCredit} />
      </div>
      <p className="bank__small">{plural(ticketsIn(b))} in all.</p>
      <Wrong msg={msg} />
      <button type="submit" className="btn btn--primary" data-testid="ed-save">Check and save</button>
    </form>
  );
}


export function SaleForm({ s, onDone }: { s: SaleOf; onDone?: () => void }) {
  const guard = useGuard();
  const [who, setWho] = useState(s.who ?? "");
  const [price, setPrice] = useState(String(s.price));
  const [credit, setCredit] = useState(s.due > 0);
  const [msg, setMsg] = useState<string | null>(null);
  const p = sellAt(price);
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (p === null) return setMsg("Type the price of one ticket.");
    if (credit && !who.trim()) return setMsg("Type the customer's name to put it on credit.");
    setMsg(null);
    guard({ kind: "sale", bundle: s.bundle.id, nums: s.nums, who, price: p, credit }, onDone);
  };
  return (
    <form className="sl-form" onSubmit={save} noValidate>
      <div className="sl-form__grid">
        <Field label="Customer" wide><input className="input" value={who} maxLength={40} placeholder="Unknown customer" onChange={(e) => setWho(e.target.value)} data-testid="ed-who" /></Field>
        <Field label="Price of one ticket ₹" wide><Money value={price} onChange={setPrice} placeholder={String(DEFAULT_PRICE)} testId="ed-price" /></Field>
        <Pay credit={credit} cash="Paid" onChange={setCredit} />
      </div>
      {p === null ? null : <p className="bank__small">{plural(s.tickets)} × {formatRupees(p)} = {formatRupees(round2(s.tickets * p))}{credit ? ". Payments are written on your Credit page." : ""}</p>}
      <Wrong msg={msg} />
      <button type="submit" className="btn btn--primary" data-testid="ed-save">Check and save</button>
    </form>
  );
}

/** Puts a customer's name on something sold without one, or corrects it. */
export function NameIt({ who, onSave }: { who?: string | undefined; onSave: (who: string, done: () => void) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) return <button type="button" className="name-it" onClick={() => { setName(who ?? ""); setOpen(true); }} data-testid="name-it">{who ? "Change name" : "Add customer name"}</button>;
  return (
    <form className="name-it__form" noValidate onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name, () => setOpen(false)); }}>
      <label className="field"><span className="field__label">Customer's name</span><input className="input" maxLength={40} autoComplete="off" autoFocus value={name} onChange={(e) => setName(e.target.value)} data-testid="name-it-who" /></label>
      <button type="submit" className="btn btn--primary" disabled={!name.trim()} data-testid="name-it-save">Save</button>
    </form>
  );
}
