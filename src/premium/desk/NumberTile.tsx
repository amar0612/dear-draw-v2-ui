import { useState, type FormEvent } from "react";
import { IconCheck, IconUndo } from "../../components/icons";
import { DEFAULT_PRICE, formatRupees } from "../../ledger/domain";
import { parseAmount } from "../../seller/domain";
import { openInRow, sellNumbers, undoSale, usualPrice } from "../../seller/sales";
import { Sheet } from "../components/Sheet";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { expandTo, SLOT_LABEL, type StockBatch } from "../receipt";
import { giveBack, heldIn, markLeft, markSold, putOnHold, returnedIn } from "../stock";

const pad = (n: number) => String(n).padStart(5, "0");
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
type Panel = "name" | "hold" | "row";

/** One number, in two parts: the wide part sells it, the narrow part opens the other choices. */
export function NumberTile({ b, n, onMore }: { b: StockBatch; n: number; onMore: (n: number) => void }) {
  const sold = b.sold.includes(n);
  const hold = heldIn(b).find((h) => h.n === n);
  const back = returnedIn(b).includes(n);
  return (
    <div className="num" data-state={sold ? "sold" : hold ? "hold" : back ? "back" : undefined} data-testid="num">
      <button type="button" aria-pressed={sold} aria-label={`${pad(n)}${hold ? ", on hold" : back ? ", returned" : ""}, sold`} onClick={() => {
        haptic(sold ? HAPTIC_TAP : HAPTIC_SOLD);
        if (sold) undoSale(b.id, n); else markSold(b.id, n);
      }}>
        <b>{pad(n)}</b>{sold ? <small>{b.sales?.find((x) => x.n === n)?.who ?? "Sold"}</small> : hold ? <small>{hold.who ?? "On hold"}</small> : back ? <small>Returned</small> : null}
      </button>
      <button type="button" aria-haspopup="dialog" aria-label={`More for ${pad(n)}`} onClick={() => onMore(n)}><i /><i /><i /></button>
    </div>
  );
}

const Tag = () => <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 6h15l14 14-15 15L6 21z" fill="#f0a03c" /><circle cx="13" cy="13" r="3" fill="#fff6df" /></svg>;
const Person = () => <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 37c0-10 6-15 15-15s15 5 15 15z" fill="#c3291d" /><circle cx="20" cy="13" r="8" fill="#bf7b4d" /><path d="M12 12c0-11 16-11 16 0-4-3-12-3-16 0z" fill="#2b1804" /></svg>;
const Row = () => <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="5" width="34" height="8" rx="2" fill="#c3291d" /><rect x="3" y="16" width="34" height="8" rx="2" fill="#c3291d" /><rect x="3" y="27" width="34" height="8" rx="2" fill="#e6c9a0" /></svg>;

const Back = () => <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="11" y="14" width="26" height="18" rx="3" fill="#1c78a8" /><path d="M13 5L4 13l9 8M5 13h16a8 8 0 0 1 8 8" fill="none" stroke="#125c82" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The choices behind the narrow part of a number. */
export function NumberSheet({ b, n, onClose }: { b: StockBatch; n: number; onClose: () => void }) {
  const sold = b.sold.includes(n);
  const sale = b.sales?.find((x) => x.n === n);
  const hold = heldIn(b).find((h) => h.n === n);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [who, setWho] = useState(sale?.who ?? hold?.who ?? "");
  const [price, setPrice] = useState(String(sale?.price ?? hold?.price ?? usualPrice(b)));
  const [credit, setCredit] = useState(!!sale?.credit);
  const [first, setFirst] = useState(pad(n));
  const [last, setLast] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const done = (fn: () => void) => { haptic(HAPTIC_SOLD); fn(); onClose(); };
  const toggle = (p: Panel) => { setPanel(panel === p ? null : p); setErr(null); };
  const each = price.trim() ? parseAmount(price) : DEFAULT_PRICE;

  const from = first.length === 5 ? Number(first) : NaN;
  const to = last && Number.isFinite(from) ? expandTo(from, last) : NaN;
  const rowOk = from >= b.from && to >= from && to <= b.to;
  const row = rowOk ? openInRow(b, from, to) : [];

  const submit = (nums: number[], needName: boolean) => (e: FormEvent) => {
    e.preventDefault();
    if (panel === "row" && !rowOk) return setErr(`Type two numbers between ${pad(b.from)} and ${pad(b.to)}, the smaller one first.`);
    if (panel === "row" && !nums.length) return setErr("These numbers are already sold or on hold.");
    if (needName && !who.trim()) return setErr("Type the customer's name.");
    if (credit && !who.trim()) return setErr("Type the customer's name, so you know who owes you.");
    if (each === null) return setErr("Type the price of one ticket.");
    done(() => sellNumbers(b, nums, { who, price: each, credit }));
  };

  const fields = (label: string, numbers: number, id: string, pay: boolean) => (
    <>
      <label>{label}<input className="input" maxLength={40} autoComplete="off" value={who} onChange={(e) => { setWho(e.target.value); setErr(null); }} data-testid={`${id}-who`} /></label>
      <label>Price of one ticket ₹<input className="input" inputMode="decimal" maxLength={8} value={price} onChange={(e) => { setPrice(e.target.value); setErr(null); }} data-testid={`${id}-price`} /></label>
      {pay ? (
        <div className="pay" role="group" aria-label="Payment">
          <button type="button" aria-pressed={!credit} onClick={() => setCredit(false)}>Paid</button>
          <button type="button" aria-pressed={credit} onClick={() => setCredit(true)}>On credit</button>
        </div>
      ) : null}
      {each !== null && numbers ? <p className="choice__sum">{count(numbers * b.perNumber, "ticket")} × {formatRupees(each)} = <b>{formatRupees(numbers * b.perNumber * each)}</b></p> : null}
      {err ? <p className="field__error" role="alert">{err}</p> : null}
    </>
  );

  return (
    <Sheet title={`${b.series} ${pad(n)}`} eyebrow={`${SLOT_LABEL[b.slot]} · ${count(b.perNumber, "ticket")}${sold ? ` · Sold${sale?.who ? ` to ${sale.who}` : ""}` : hold ? ` · On hold${hold.who ? ` for ${hold.who}` : ""}` : ""}`} onClose={onClose} top testId="number-sheet">
      <div className="choices paper">
        {sold ? (
          <button type="button" className="btn btn--primary" onClick={() => done(() => undoSale(b.id, n))}><IconUndo aria-hidden="true" /> Not sold after all</button>
        ) : (
          <button type="button" className="btn choices__sold" onClick={() => done(() => markSold(b.id, n))}><IconCheck aria-hidden="true" /> {hold?.who ? `Sold to ${hold.who}` : "Sold, no name"}</button>
        )}
        <div className="choice">
          <button type="button" aria-expanded={panel === "name"} onClick={() => toggle("name")}><Person /><span><b>{sold ? "Who bought it?" : "Sold, with a name"}</b><small>Paid now or on credit</small></span></button>
          {panel === "name" ? (
            <form onSubmit={submit([n], true)} noValidate>
              {fields("Customer's name", 1, "sale", true)}
              <button type="submit" className="btn choices__sold">{sold ? "Save" : "Mark sold"}</button>
            </form>
          ) : null}
        </div>
        {sold ? null : (
          <>
            <div className="choice">
              <button type="button" aria-expanded={panel === "row"} onClick={() => toggle("row")}><Row /><span><b>Sell a row</b><small>Many numbers in one go</small></span></button>
              {panel === "row" ? (
                <form onSubmit={submit(row, false)} noValidate>
                  <div className="choice__two">
                    <label>First number<input className="input" inputMode="numeric" maxLength={5} value={first} onChange={(e) => { setFirst(e.target.value.replace(/\D/g, "")); setErr(null); }} data-testid="row-first" /></label>
                    <label>Last number<input className="input" inputMode="numeric" maxLength={5} placeholder={pad(b.to)} value={last} onChange={(e) => { setLast(e.target.value.replace(/\D/g, "")); setErr(null); }} data-testid="row-last" /></label>
                  </div>
                  {fields("Customer's name, if you know it", row.length, "row", true)}
                  <button type="submit" className="btn choices__sold">{row.length ? `Mark ${count(row.length, "number")} sold` : "Mark this row sold"}</button>
                  <small>Numbers already sold or on hold are skipped.</small>
                </form>
              ) : null}
            </div>
            <div className="choice">
              <button type="button" onClick={() => done(() => (returnedIn(b).includes(n) ? markLeft(b.id, n) : giveBack(b.id, [n])))} data-testid="give-back"><Back /><span><b>{returnedIn(b).includes(n) ? "Not returned after all" : "Returned to the agency"}</b><small>{returnedIn(b).includes(n) ? "Puts it back for sale" : "You get its price back"}</small></span></button>
            </div>
            <div className="choice">
              <button type="button" aria-expanded={panel === "hold"} onClick={() => toggle("hold")}><Tag /><span><b>{hold ? "Change the hold" : "Keep on hold"}</b><small>Put it aside for someone until the draw</small></span></button>
              {panel === "hold" ? (
                <form noValidate onSubmit={(e) => { e.preventDefault(); if (each === null) return setErr("Type the price of one ticket."); done(() => putOnHold(b.id, n, who, each)); }}>
                  {fields("Who is it for, if you know", 1, "hold", false)}
                  <button type="submit" className="btn btn--primary">Keep on hold</button>
                  {hold ? <button type="button" className="btn" onClick={() => done(() => markLeft(b.id, n))}>Take off hold</button> : null}
                </form>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
