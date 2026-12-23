import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { formatDrawDate } from "../../domain/time";
import { formatRupees, PRIZES, round2, type TierId } from "../../ledger/domain";
import { Sheet } from "../../premium/components/Sheet";
import { drawInstant } from "../../premium/draws";
import { plural, plusMinus, type SoldLine } from "../book";
import { changedAfterDraw, numbersIn, pad5, partyHistory, type Bundle, type BundleOutcome, type CreditEntry, type PartyBalance, type PartyLine, type SellerPrizes } from "../domain";
import { drawOf, editBundlePaid, editCounts, editFirst, editPrizes, editPurchase, editSale, editSettled, rangeOf } from "../edits";
import type { ShopLedger } from "../store";
import { Trail } from "./parts";
import { toneOf } from "./view";

const money = (raw: string): number | null => {
  const n = Number(raw.replace(/[,₹\s]/g, ""));
  return raw.trim() && Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? round2(n) : null;
};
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
function Past({ edits }: { edits: ShopLedger["history"] }) {
  return edits.length ? <section className="bank-past"><h3>Earlier versions</h3><Trail edits={edits} /></section> : null;
}
const said = (msg: string | null) => (msg ? <p className="bank__small" role="status">{msg}</p> : null);

/* ---------- A bundle of tickets ---------- */

export function BundleSheet({ r, now, ledger, onClose }: { r: BundleOutcome; now: number; ledger: ShopLedger; onClose: () => void }) {
  const b = r.bundle;
  const after = drawInstant(b.date, b.slot) <= now;
  return (
    <Sheet plain title={`${b.series} ${rangeOf(b)}`} eyebrow={drawOf(b)} onClose={onClose} testId="sl-sheet">
      <div className="sl-sheet">
        <dl className="sl-stats">
          {([["Tickets", `${r.tickets}`], [after ? "Sold" : "To sell", `${r.sold}`], ["Returned", `${r.returned}`], ["Kept", `${r.unsold}`], ["Cost", formatRupees(r.cost)], ["Refund", formatRupees(r.refund)], ["Sales", after ? formatRupees(r.sales) : "–"], ["Profit", r.status === "waiting" ? "–" : plusMinus(r.profit), r.status === "waiting" ? "" : toneOf(r.profit)]] as [string, string, string?][]).map(([k, v, t]) => (
            <div key={k} className="sl-stat"><dt>{k}</dt><dd className={t}>{v}</dd></div>
          ))}
        </dl>
        {r.firstToConfirm ? (
          <div className="sl-alert" data-testid="sl-first">
            <p><strong>{r.firstToConfirm.number} is the 1st prize number</strong> (series {r.firstToConfirm.series}). Did you have that series?</p>
            <div className="sl-actions">
              <button type="button" className="btn btn--primary" onClick={() => editFirst(b, { held: true, unsold: false })}>Yes, sold it</button>
              <button type="button" className="btn" onClick={() => editFirst(b, { held: true, unsold: true })}>Yes, kept it</button>
              <button type="button" className="btn" onClick={() => editFirst(b, { held: true, unsold: false, returned: true })}>Yes, returned it</button>
              <button type="button" className="btn btn--ghost" onClick={() => editFirst(b, { held: false, unsold: false })}>No</button>
            </div>
          </div>
        ) : b.first ? <p className="bank__small">1st prize series: {b.first.held ? (b.first.returned ? "returned to the agency" : b.first.unsold ? "kept" : "sold") : "not yours"}. <button type="button" className="sl-link" onClick={() => editFirst(b, undefined)}>Change</button></p> : null}
        <PurchaseForm key={`${b.supplier}${b.buyPrice}${b.sellPrice}${b.paid}${b.paidSoFar ?? 0}${b.refundReceived ? 1 : 0}`} b={b} r={r} />
        {!after && b.deskId ? (
          <div className="bank-note"><p>Until the draw, sales and returns come from your Tickets page.</p><Link className="btn" to="/premium/tickets">Open Tickets</Link></div>
        ) : <Counts b={b} r={r} after={after} />}
        <Past edits={ledger.history.filter((e) => e.item === b.id)} />
      </div>
    </Sheet>
  );
}

function PurchaseForm({ b, r }: { b: Bundle; r: BundleOutcome }) {
  const [supplier, setSupplier] = useState(b.supplier);
  const [buy, setBuy] = useState(b.buyPrice ? String(b.buyPrice) : "");
  const [sell, setSell] = useState(String(b.sellPrice));
  const [credit, setCredit] = useState(b.paid === "credit");
  const [paid, setPaid] = useState(String(b.paidSoFar ?? 0));
  const [refund, setRefund] = useState(!!b.refundReceived);
  const [msg, setMsg] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const name = supplier.replace(/\s+/g, " ").trim().slice(0, 40);
    const [bp, sp, pf] = [money(buy), money(sell), credit ? money(paid) : 0];
    if (!name) return setMsg("Type the agency's name.");
    if (bp === null || sp === null) return setMsg("Type both prices, for one ticket.");
    if (pf === null || pf > round2(r.tickets * bp)) return setMsg(`Paid so far should be between ₹0 and ${formatRupees(round2(r.tickets * (bp ?? 0)))}.`);
    editPurchase(b, { supplier: name, buyPrice: bp, sellPrice: sp, paid: credit ? "credit" : "now", paidSoFar: pf, refundReceived: refund });
  };
  return (
    <form className="sl-form" onSubmit={save} noValidate>
      <h3 className="sl-sub">Bought from</h3>
      <div className="sl-form__grid">
        <Field label="Agency" wide><input className="input" value={supplier} maxLength={40} onChange={(e) => setSupplier(e.target.value)} data-testid="ed-agency" /></Field>
        <Field label="You paid, for one ₹"><Money value={buy} onChange={setBuy} placeholder="6.62" testId="ed-buy" /></Field>
        <Field label="You sell, for one ₹"><Money value={sell} onChange={setSell} /></Field>
        <Pay credit={credit} cash="Paid cash" onChange={setCredit} />
        {credit ? <Field label={`Paid so far, of ${formatRupees(r.cost)}`} wide><Money value={paid} onChange={setPaid} testId="ed-paid" /></Field> : null}
      </div>
      {r.returned && !credit ? <label className="sl-rc-ack"><input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} /> The {formatRupees(r.refund)} refund has been received</label> : null}
      {r.returned && credit ? <p className="bank__small">The {formatRupees(r.refund)} refund is taken off what you owe.</p> : null}
      {msg ? <p className="field__error" role="alert">{msg}</p> : null}
      <button type="submit" className="btn btn--primary" data-testid="ed-save">Save changes</button>
    </form>
  );
}

function Counts({ b, r, after }: { b: Bundle; r: BundleOutcome; after: boolean }) {
  const [pick, setPick] = useState<string | null>(null);
  const [kept, setKept] = useState(0);
  const [back, setBack] = useState(0);
  const open = (num: string) => { setPick(pick === num ? null : num); setKept(b.unsold[num] ?? 0); setBack(b.returned?.[num] ?? 0); };
  const step = (label: string, v: number, set: (n: number) => void, most: number) => (
    <div className="sl-stepper"><span>{label}</span>
      <button type="button" className="btn" aria-label={`One fewer ${label.toLowerCase()}`} disabled={v <= 0} onClick={() => set(v - 1)}>−</button><b aria-live="polite">{v}</b>
      <button type="button" className="btn" aria-label={`One more ${label.toLowerCase()}`} disabled={v >= most} onClick={() => set(v + 1)}>+</button>
    </div>
  );
  return (
    <div>
      <h3 className="sl-sub">Sold, returned or kept</h3>
      <p className="bank__small">{after ? "Tap a number to correct it. Returns are locked, because the draw has happened." : "Tap a number to correct it."}</p>
      {changedAfterDraw(b, (x) => drawInstant(x.date, x.slot)) ? <p className="sl-alert" data-testid="sl-flag">Unsold tickets were changed after the draw.</p> : null}
      <div className="sl-grid" role="group" aria-label="Numbers">
        {numbersIn(b).map((n) => {
          const num = pad5(n);
          const u = b.unsold[num] ?? 0;
          const rn = b.returned?.[num] ?? 0;
          return (
            <button key={num} type="button" className={`sl-num${u ? " has-unsold" : ""}${rn ? " has-returned" : ""}${pick === num ? " is-picked" : ""}`} aria-pressed={pick === num} onClick={() => open(num)} aria-label={`${num}${rn ? `, ${rn} returned` : ""}${u ? `, ${u} kept` : ""}`}>
              {num}{rn ? <span className="sl-num__badge sl-num__badge--ret">{rn}</span> : null}{u ? <span className="sl-num__badge">{u}</span> : null}
            </button>
          );
        })}
      </div>
      <p className="bank-key"><i data-part="2" /> Kept <i data-part="1" /> Returned{r.returned ? `, ${formatRupees(r.refund)} back` : ""}</p>
      {pick ? (
        <div className="sl-steppers" data-testid="sl-stepper">
          <p className="sl-steppers__num">{pick} · {b.perNumber - kept - back} of {b.perNumber} sold</p>
          {step("Kept", kept, setKept, b.perNumber - back)}
          {after ? null : step("Returned", back, setBack, b.perNumber - kept)}
          <button type="button" className="btn btn--primary" disabled={kept === (b.unsold[pick] ?? 0) && back === (b.returned?.[pick] ?? 0)} onClick={() => { editCounts(b, pick, { unsold: kept, returned: back }, after); setPick(null); }}>Save {pick}</button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- A sale ---------- */

export function SaleSheet({ l, ledger, onClose }: { l: SoldLine; ledger: ShopLedger; onClose: () => void }) {
  const [who, setWho] = useState(l.who ?? "");
  const [price, setPrice] = useState(String(l.price));
  const [credit, setCredit] = useState(l.due > 0);
  const [settled, setSettled] = useState(String(l.credit?.settled ?? 0));
  const [msg, setMsg] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const p = money(price);
    const s = money(settled);
    if (p === null) return setMsg("Type the price of one ticket.");
    if (credit && !who.trim()) return setMsg("Type the customer's name to put it on credit.");
    if (credit && (s === null || s > round2(l.tickets * p))) return setMsg(`Paid so far should be between ₹0 and ${formatRupees(round2(l.tickets * p))}.`);
    editSale(l, { who, price: p, credit, settled: s ?? 0 });
    onClose();
  };
  return (
    <Sheet plain title={`${l.series} ${l.text}`} eyebrow={drawOf(l)} onClose={onClose} testId="sale-sheet">
      <div className="sl-sheet">
        <p className="sl-credit-total"><span className="sl-total__label">{plural(l.tickets)} × {formatRupees(l.price)}</span><b>{formatRupees(l.amount)}</b></p>
        {l.batchId ? (
          <form className="sl-form" onSubmit={save} noValidate>
            <div className="sl-form__grid">
              <Field label="Customer" wide><input className="input" value={who} maxLength={40} placeholder="Unknown customer" onChange={(e) => setWho(e.target.value)} data-testid="ed-who" /></Field>
              <Field label="Price of one ticket ₹" wide><Money value={price} onChange={setPrice} testId="ed-price" /></Field>
              <Pay credit={credit} cash="Paid" onChange={setCredit} />
              {credit ? <Field label="Paid so far ₹" wide><Money value={settled} onChange={setSettled} testId="ed-settled" /></Field> : null}
            </div>
            {msg ? <p className="field__error" role="alert">{msg}</p> : null}
            <button type="submit" className="btn btn--primary" data-testid="ed-save">Save changes</button>
          </form>
        ) : <p className="bank__small">These tickets are not on your Tickets page, so there is no sale to correct. Tickets sold are counted as what was not returned or kept.</p>}
        <Past edits={ledger.history.filter((e) => e.item === l.credit?.id || (e.item === l.bundle.id && e.label.startsWith(`${l.series} ${l.text} `)))} />
      </div>
    </Sheet>
  );
}

/* ---------- Money owed ---------- */

export function PartySheet({ p, ledger, onClose }: { p: PartyBalance; ledger: ShopLedger; onClose: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const lines = partyHistory(p, ledger.credit, ledger.bundles);
  return (
    <Sheet plain title={p.party} eyebrow={p.kind === "customer" ? "Customer" : "Agency"} onClose={onClose} testId="sl-party">
      <p className="sl-credit-total"><span className="sl-total__label">{p.kind === "customer" || p.balance < 0 ? "Owes you" : "You owe"}</span><b>{formatRupees(Math.abs(p.balance))}</b></p>
      <ul className="bank-hist">
        {lines.map((l) => {
          const body = <><span><b>{l.text}</b><small>{formatDrawDate(l.date, "short")}</small></span><strong>{plusMinus(l.amount)}</strong></>;
          return <li key={l.id}>{l.pay ? <button type="button" aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? null : l.id)}>{body}</button> : <div>{body}</div>}{open === l.id ? <PaidForm l={l} onDone={() => setOpen(null)} /> : null}</li>;
        })}
      </ul>
      <p className="bank__small">Tap an amount on credit to write how much of it has been paid.</p>
    </Sheet>
  );
}

function PaidForm({ l, onDone }: { l: PartyLine; onDone: () => void }) {
  const entry: CreditEntry | undefined = l.pay?.credit;
  const b = l.pay?.bundle;
  const [v, setV] = useState(String(entry?.settled ?? b?.paidSoFar ?? 0));
  const [msg, setMsg] = useState<string | null>(null);
  const put = (n: number) => { if (entry) editSettled(entry, n); else if (b) editBundlePaid(b, n); onDone(); };
  return (
    <form className="bank-pay" noValidate onSubmit={(e) => { e.preventDefault(); const n = money(v); if (n === null || n > l.amount) setMsg(`Type an amount up to ${formatRupees(l.amount)}.`); else put(n); }}>
      <Field label={`Paid so far, of ${formatRupees(l.amount)}`}><Money value={v} onChange={setV} testId="pay-amount" /></Field>
      <button type="submit" className="btn">Save</button>
      <button type="button" className="btn btn--primary" onClick={() => put(l.amount)}>All of it is paid</button>
      {msg ? <p className="field__error" role="alert">{msg}</p> : null}
    </form>
  );
}

/* ---------- Seller prizes ---------- */

export function PrizesSheet({ ledger, onClose }: { ledger: ShopLedger; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(PRIZES.map((p) => [p.id, ledger.sellerPrizes[p.id]?.toString() ?? ""])));
  const [msg, setMsg] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const next: SellerPrizes = {};
    for (const p of PRIZES) {
      const raw = v[p.id] ?? "";
      if (!raw.trim()) continue;
      const n = money(raw);
      if (n === null) return setMsg(`The ${p.label} amount should be a number.`);
      next[p.id as TierId] = n;
    }
    editPrizes(next);
    onClose();
  };
  return (
    <Sheet plain title="Your seller prizes" eyebrow="For one winning ticket" onClose={onClose} testId="prizes-sheet">
      <form className="sl-form" onSubmit={save} noValidate>
        <p className="bank__small">Write what the agency pays you when a ticket from your shop wins. Many result sheets print it as the seller amount. If tax is cut, write what you really receive. Leave a box empty if you get nothing or are not sure.</p>
        {ledger.samplePrizes ? <p className="sl-alert">These are sample amounts from the demo month. Check yours with your agency.</p> : null}
        <div className="sl-form__grid">{PRIZES.map((p) => <Field key={p.id} label={`${p.label} ₹`}><Money value={v[p.id] ?? ""} onChange={(x) => setV({ ...v, [p.id]: x })} testId={`rate-${p.id}`} /></Field>)}</div>
        {said("A change here also changes the profit of past draws.")}
        {msg ? <p className="field__error" role="alert">{msg}</p> : null}
        <button type="submit" className="btn btn--primary" data-testid="rates-save">Save seller prizes</button>
      </form>
      <Past edits={ledger.history.filter((e) => e.item === "rates")} />
    </Sheet>
  );
}
