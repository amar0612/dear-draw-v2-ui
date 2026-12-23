import { useState, type FormEvent } from "react";
import { IconCheck, IconUndo } from "../../components/icons";
import { DEFAULT_PRICE } from "../../ledger/domain";
import { parseAmount } from "../../seller/domain";
import { shopLedgerStore } from "../../seller/store";
import { Sheet } from "../components/Sheet";
import { istDate } from "../draws";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { expandTo, SLOT_LABEL, type StockBatch } from "../receipt";
import { heldIn, markLeft, markSold, putOnHold, sellRow } from "../stock";

const pad = (n: number) => String(n).padStart(5, "0");
type Panel = "hold" | "credit" | "row";

/** One number, in two parts: the wide part sells it, the narrow part opens the other choices. */
export function NumberTile({ b, n, onMore }: { b: StockBatch; n: number; onMore: (n: number) => void }) {
  const sold = b.sold.includes(n);
  const hold = heldIn(b).find((h) => h.n === n);
  return (
    <div className="num" data-state={sold ? "sold" : hold ? "hold" : undefined} data-testid="num">
      <button type="button" aria-pressed={sold} aria-label={`${pad(n)}${hold ? ", on hold" : ""}, sold`} onClick={() => {
        haptic(sold ? HAPTIC_TAP : HAPTIC_SOLD);
        if (sold) markLeft(b.id, n); else markSold(b.id, n);
      }}>
        <b>{pad(n)}</b>{sold ? <small>Sold</small> : hold ? <small>{hold.who ?? "On hold"}</small> : null}
      </button>
      <button type="button" aria-haspopup="dialog" aria-label={`More for ${pad(n)}`} onClick={() => onMore(n)}><i /><i /><i /></button>
    </div>
  );
}

const Tag = () => <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 6h15l14 14-15 15L6 21z" fill="#f0a03c" /><circle cx="13" cy="13" r="3" fill="#fff6df" /></svg>;
const Coin = () => <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="#ffd05c" /><path d="M14 13h12M14 18h12M15 13c9 0 9 9 0 9l8 7" stroke="#7a4a08" strokeWidth="2.600" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Row = () => <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="5" width="34" height="8" rx="2" fill="#c3291d" /><rect x="3" y="16" width="34" height="8" rx="2" fill="#c3291d" /><rect x="3" y="27" width="34" height="8" rx="2" fill="#e6c9a0" /></svg>;

/** The choices behind the narrow part of a number. */
export function NumberSheet({ b, n, onClose }: { b: StockBatch; n: number; onClose: () => void }) {
  const sold = b.sold.includes(n);
  const hold = heldIn(b).find((h) => h.n === n);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [who, setWho] = useState(hold?.who ?? "");
  const [amount, setAmount] = useState(String(b.perNumber * DEFAULT_PRICE));
  const [last, setLast] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const done = (fn: () => void) => { haptic(HAPTIC_SOLD); fn(); onClose(); };
  const toggle = (p: Panel) => { setPanel(panel === p ? null : p); setErr(null); };
  const tickets = `${b.perNumber} ${b.perNumber === 1 ? "ticket" : "tickets"}`;

  const onCredit = (e: FormEvent) => {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!who.trim()) return setErr("Type the customer's name.");
    if (a === null) return setErr("Type the amount.");
    done(() => {
      markSold(b.id, n);
      shopLedgerStore().addCredit({ id: `cr${Date.now().toString(36)}${n}`, kind: "customer", party: who.trim().slice(0, 40), date: istDate(Date.now()), type: "given", amount: a, note: `${b.series} ${pad(n)}, ${tickets}`, addedAt: new Date().toISOString() });
    });
  };
  const onRow = (e: FormEvent) => {
    e.preventDefault();
    const to = last ? expandTo(n, last) : 0;
    if (to <= n || to > b.to) return setErr(`Type a number from ${pad(n + 1)} to ${pad(b.to)}.`);
    done(() => sellRow(b.id, n, to));
  };

  return (
    <Sheet title={`${b.series} ${pad(n)}`} eyebrow={`${SLOT_LABEL[b.slot]} · ${tickets}${sold ? " · Sold" : hold ? " · On hold" : ""}`} onClose={onClose} top testId="number-sheet">
      <div className="choices paper">
        {sold ? (
          <button type="button" className="btn btn--primary" onClick={() => done(() => markLeft(b.id, n))}><IconUndo aria-hidden="true" /> Not sold after all</button>
        ) : (
          <button type="button" className="btn choices__sold" onClick={() => done(() => markSold(b.id, n))}><IconCheck aria-hidden="true" /> Sold</button>
        )}
        <div className="choice">
          <button type="button" aria-expanded={panel === "hold"} onClick={() => toggle("hold")}><Tag /><span><b>{hold ? "Change the hold" : "Keep on hold"}</b><small>Put it aside for someone until the draw</small></span></button>
          {panel === "hold" ? (
            <form onSubmit={(e) => { e.preventDefault(); done(() => putOnHold(b.id, n, who)); }}>
              <label>Who is it for? You can leave this empty<input className="input" maxLength={40} value={who} onChange={(e) => setWho(e.target.value)} data-testid="hold-who" /></label>
              <button type="submit" className="btn btn--primary">Keep on hold</button>
              {hold ? <button type="button" className="btn" onClick={() => done(() => markLeft(b.id, n))}>Take off hold</button> : null}
            </form>
          ) : null}
        </div>
        {sold ? null : (
          <>
            <div className="choice">
              <button type="button" aria-expanded={panel === "credit"} onClick={() => toggle("credit")}><Coin /><span><b>Sold on credit</b><small>Mark it sold and write it in the credit book</small></span></button>
              {panel === "credit" ? (
                <form onSubmit={onCredit} noValidate>
                  <label>Customer's name<input className="input" maxLength={40} value={who} onChange={(e) => { setWho(e.target.value); setErr(null); }} data-testid="credit-who" /></label>
                  <label>Amount ₹<input className="input" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setErr(null); }} /></label>
                  {err ? <p className="field__error" role="alert">{err}</p> : null}
                  <button type="submit" className="btn btn--primary">Sold on credit</button>
                </form>
              ) : null}
            </div>
            {n < b.to ? (
              <div className="choice">
                <button type="button" aria-expanded={panel === "row"} onClick={() => toggle("row")}><Row /><span><b>Sell a row</b><small>Mark many numbers sold in one go</small></span></button>
                {panel === "row" ? (
                  <form onSubmit={onRow} noValidate>
                    <label>Sold from {pad(n)} up to<input className="input" inputMode="numeric" maxLength={5} placeholder={pad(b.to)} value={last} onChange={(e) => { setLast(e.target.value.replace(/\D/g, "")); setErr(null); }} data-testid="row-last" /></label>
                    {err ? <p className="field__error" role="alert">{err}</p> : null}
                    <button type="submit" className="btn btn--primary">Mark this row sold</button>
                    <small>Numbers on hold in the row stay on hold.</small>
                  </form>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </div>
    </Sheet>
  );
}
