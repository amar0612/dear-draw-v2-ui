import { useState } from "react";
import { IconAlert, IconCheck } from "../../components/icons";
import { batchCount, MAX_RANGE, missingRows, SERIES_COUNTS, SLOT_LABEL, SLOT_LETTER, type DrawSlot, type ParsedRow, type StockBatch } from "../receipt";
import { SLOTS } from "../draws";
import { readPurchase, type PurchaseText } from "../purchase";
import { formatRupees, round2 } from "../../ledger/domain";
import { PurchaseBox } from "./PurchaseBox";

/** The totals printed at the foot of the receipt, if they could be read. */
export interface PaperTotal { tickets: number | null; amount: number | null }

interface EditRow {
  include: boolean;
  batch: StockBatch;
  issues: string[];
}

const pad = (n: number) => String(n).padStart(5, "0");
const TONE: Record<DrawSlot, string> = { "1pm": "sun", "6pm": "dusk", "8pm": "night" };

/** Keeps what is being typed as typed, so a half-typed number is not padded with zeros. */
function NumberBox({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(pad(value));
  return (
    <label>{label}
      <input className="input" inputMode="numeric" maxLength={5} value={text} onChange={(e) => { const t = e.target.value.replace(/\D/g, ""); setText(t); onChange(t.length === 5 ? Number(t) : -1); }} />
    </label>
  );
}

/** The seller checks every row read from the receipt before it is saved. */
export function ReceiptReview({ rows, unreadable, bought, paper, photo, sample, onSave, onCancel }: { /** The seller's photo, to compare with. */ photo?: string | null; /** Made-up rows, not read from a photo. */ sample?: boolean; rows: ParsedRow[]; unreadable: string[]; /** Agency and price as read from the receipt. */ bought: PurchaseText; paper: PaperTotal; onSave: (b: StockBatch[]) => void; onCancel: () => void }) {
  const [edit, setEdit] = useState<EditRow[]>(() => rows.filter((r) => r.batch).map((r) => ({ include: true, batch: r.batch as StockBatch, issues: r.issues })));
  const [open, setOpen] = useState<string | null>(null);
  const [buy, setBuy] = useState(bought);
  const purchase = readPurchase(buy);
  const [printed, setPrinted] = useState({ tickets: paper.tickets?.toString() ?? "", amount: paper.amount?.toString() ?? "" });
  const [accepted, setAccepted] = useState<string | null>(null);
  const set = (i: number, patch: Partial<StockBatch>) =>
    setEdit((e) => e.map((r, k) => (k === i ? { ...r, issues: [], batch: { ...r.batch, ...patch } } : r)));

  const gaps = missingRows(rows);
  const chosen = edit.filter((r) => r.include);
  const valid = (b: StockBatch) => /^\d{2}[A-Z]$/.test(b.series) && b.from >= 0 && b.to >= b.from && b.to <= 99999 && batchCount(b) <= MAX_RANGE && b.perNumber > 0 && /^\d{4}-\d{2}-\d{2}$/.test(b.drawDate);
  const bad = chosen.filter((r) => !valid(r.batch)).length;
  const flagged = edit.filter((r) => r.include && r.issues.length).length;

  if (!edit.length) {
    return (
      <div className="review">
        <p className="field__error">No ticket rows could be read from this photo.</p>
        {photo ? <img className="rcheck__photo" src={photo} alt="Your photo" /> : null}
        <ul className="rcheck__tips"><li>Lay the paper flat, in good light.</li><li>Fill the screen with the receipt, top to bottom.</li><li>Hold still until the numbers look sharp.</li></ul>
        <button type="button" className="btn btn--primary" onClick={onCancel}>Try another photo</button>
      </div>
    );
  }

  const total = chosen.reduce((n, r) => n + (valid(r.batch) ? batchCount(r.batch) : 0), 0);

  // The rows are added up and held against the totals printed on the paper.
  const count = chosen.reduce((n, r) => n + (valid(r.batch) ? batchCount(r.batch) * r.batch.perNumber : 0), 0);
  const price = purchase && typeof purchase !== "string" ? purchase.price : 0;
  const worth = round2(count * price);
  const read = (t: string) => (t.trim() ? Number(t.replace(/[,₹\s]/g, "")) : null);
  const [onPaper, paidOnPaper] = [read(printed.tickets), read(printed.amount)];
  const ticketsOk = onPaper === null ? null : onPaper === count;
  // Agencies round the total to the rupee.
  const amountOk = paidOnPaper === null || !price ? null : Math.abs(paidOnPaper - worth) < 1;
  const differs = ticketsOk === false || amountOk === false;
  const state = `${count}|${worth}|${printed.tickets}|${printed.amount}`;
  const stop = differs && accepted !== state;

  return (
    <div className="rcheck" data-testid="receipt-review">
      <div className="rcheck__top">
        {sample ? <p className="rcheck__sample" data-testid="sample-note">This is a sample. These tickets are made up, not from your receipt.</p> : null}
        <h3>{edit.length} {sample ? "sample " : ""}{edit.length === 1 ? "row" : "rows"} {sample ? "" : photo ? "read from your photo" : "read"}</h3>
        <p>{flagged ? <><strong>{flagged} to check</strong> against the paper. Tap a row to fix it.</> : "Compare with the paper. Tap a row to fix it."}</p>
      </div>
      {photo && !sample ? <details className="rcheck__see"><summary>See your photo</summary><img className="rcheck__photo" src={photo} alt="Your receipt" /></details> : null}
      {gaps.length ? <p className="field__error" data-testid="missing-rows">{gaps.length === 1 ? "Row" : "Rows"} {gaps.join(", ")} on the paper {gaps.length === 1 ? "was" : "were"} not read. Type {gaps.length === 1 ? "it" : "them"} in after saving.</p> : null}
      {unreadable.length && !gaps.length ? <p className="field__error">{unreadable.length} more {unreadable.length === 1 ? "line" : "lines"} could not be read. Type {unreadable.length === 1 ? "it" : "them"} in after saving.</p> : null}
      {SLOTS.map((slot) => {
        const rowsHere = edit.map((r, i) => ({ r, i })).filter((x) => x.r.batch.slot === slot);
        return rowsHere.length ? (
          <section key={slot} data-tone={TONE[slot]} aria-label={SLOT_LABEL[slot]}>
            <h4>{SLOT_LABEL[slot]}</h4>
            <ul>
              {rowsHere.map(({ r, i }) => {
                const b = r.batch;
                const ok = valid(b);
                const range = b.from < 0 || b.to < 0 ? "Number not complete" : `${pad(b.from)}${b.to !== b.from ? ` to ${pad(b.to)}` : ""}`;
                return (
                  <li key={b.id} data-off={!r.include || undefined} data-flag={!ok ? "bad" : r.issues.length ? "check" : undefined} data-testid="review-row">
                    <button type="button" className="rcheck__face" aria-expanded={open === b.id} onClick={() => setOpen(open === b.id ? null : b.id)}>
                      <b>{b.series || "?"}</b>
                      <span><strong>{range}</strong><small>{r.include ? `${b.perNumber || "?"} of each` : "Left out"}</small></span>
                      <em>{!r.include ? "Off" : !ok ? "Fix" : r.issues.length ? "Check" : <IconCheck aria-label="Looks right" />}</em>
                    </button>
                    {r.issues.length && r.include ? <p className="rcheck__why">{r.issues.join(". ")}</p> : null}
                    {open === b.id ? (
                      <div className="rcheck__edit">
                        <label>Draw
                          <select className="input" value={b.slot} onChange={(e) => { const s = e.target.value as DrawSlot; set(i, { slot: s, code: `${SLOT_LETTER[s]}${b.code.slice(1)}` }); }}>
                            {SLOTS.map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
                          </select>
                        </label>
                        <label>Draw date<input className="input" type="date" value={b.drawDate} onChange={(e) => set(i, { drawDate: e.target.value })} /></label>
                        <label>Series<input className="input" maxLength={3} autoCapitalize="characters" value={b.series} onChange={(e) => set(i, { series: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "") })} /></label>
                        <label>Tickets of each
                          <select className="input" value={b.perNumber} onChange={(e) => set(i, { perNumber: Number(e.target.value) })}>
                            {[...new Set<number>([...SERIES_COUNTS, b.perNumber])].sort((x, y) => x - y).map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </label>
                        <NumberBox label="First number" value={b.from} onChange={(from) => set(i, { from })} />
                        <NumberBox label="Last number" value={b.to} onChange={(to) => set(i, { to })} />
                        <button type="button" className="btn btn--primary" onClick={() => { set(i, {}); setOpen(null); }}>Looks right</button>
                        <button type="button" className="btn" onClick={() => { setEdit((x) => x.map((y, k) => (k === i ? { ...y, include: !y.include } : y))); setOpen(null); }}>{r.include ? "Leave out" : "Put back"}</button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null;
      })}
      <PurchaseBox value={buy} onChange={setBuy} tickets={count} />
      <section className="tally" data-state={differs ? "off" : ticketsOk || amountOk ? "ok" : undefined} aria-labelledby="tally-title" data-testid="receipt-total">
        <h4 id="tally-title">Total check</h4>
        <table>
          <thead><tr><td /><th scope="col">Rows above</th><th scope="col">On the paper</th><td /></tr></thead>
          <tbody>
            <tr><th scope="row">Tickets</th><td>{count.toLocaleString("en-IN")}</td><td><input className="input" inputMode="numeric" aria-label="Tickets on the paper" placeholder="–" value={printed.tickets} onChange={(e) => setPrinted({ ...printed, tickets: e.target.value.replace(/\D/g, "") })} data-testid="paper-tickets" /></td><td>{ticketsOk === null ? null : ticketsOk ? <IconCheck aria-label="Matches" aria-hidden={false} role="img" /> : <IconAlert aria-label="Does not match" aria-hidden={false} role="img" />}</td></tr>
            <tr><th scope="row">Amount</th><td>{price ? formatRupees(worth) : "–"}</td><td><input className="input" inputMode="decimal" aria-label="Amount on the paper" placeholder="–" value={printed.amount} onChange={(e) => setPrinted({ ...printed, amount: e.target.value.replace(/[^\d.]/g, "") })} data-testid="paper-amount" /></td><td>{amountOk === null ? null : amountOk ? <IconCheck aria-label="Matches" aria-hidden={false} role="img" /> : <IconAlert aria-label="Does not match" aria-hidden={false} role="img" />}</td></tr>
          </tbody>
        </table>
        <p role="status">{ticketsOk === false ? `${Math.abs((onPaper ?? 0) - count).toLocaleString("en-IN")} tickets ${count < (onPaper ?? 0) ? "missing from the rows. Look for a row that was not read." : "more than the paper says. Look for a wrong number."}` : amountOk === false ? `${formatRupees(round2(Math.abs((paidOnPaper ?? 0) - worth)))} apart. Check the price of one ticket.` : ticketsOk || amountOk ? "The rows add up to the paper." : "Type the totals from the foot of the paper to check that no row was missed."}</p>
        {differs ? <label className="tally__ok"><input type="checkbox" checked={accepted === state} onChange={(e) => setAccepted(e.target.checked ? state : null)} data-testid="tally-accept" />I counted the paper. Save it like this</label> : null}
      </section>
      <div className="rcheck__save">
        <button type="button" className="btn btn--primary" disabled={!chosen.length || bad > 0 || stop || typeof purchase === "string"} onClick={() => onSave(chosen.map((r) => ({ ...r.batch, qty: batchCount(r.batch) * r.batch.perNumber, ...(purchase && typeof purchase !== "string" ? { buy: purchase } : {}) })))} data-testid="review-save">
          {bad ? `Fix ${bad} ${bad === 1 ? "row" : "rows"} first` : stop ? "Totals don't match" : `Save ${total.toLocaleString("en-IN")} ${total === 1 ? "number" : "numbers"}`}
        </button>
        <button type="button" className="btn" onClick={onCancel}>Try another photo</button>
      </div>
    </div>
  );
}
