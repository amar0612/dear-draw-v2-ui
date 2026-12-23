import { useState } from "react";
import { IconCheck } from "../../components/icons";
import { batchCount, SERIES_COUNTS, SLOT_LABEL, SLOT_LETTER, type DrawSlot, type ParsedRow, type StockBatch } from "../receipt";
import { SLOTS } from "../draws";
import { readPurchase, type PurchaseText } from "../purchase";
import { PurchaseBox } from "./PurchaseBox";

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
export function ReceiptReview({ rows, unreadable, bought, onSave, onCancel }: { rows: ParsedRow[]; unreadable: string[]; /** Agency and price as read from the receipt. */ bought: PurchaseText; onSave: (b: StockBatch[]) => void; onCancel: () => void }) {
  const [edit, setEdit] = useState<EditRow[]>(() => rows.filter((r) => r.batch).map((r) => ({ include: true, batch: r.batch as StockBatch, issues: r.issues })));
  const [open, setOpen] = useState<string | null>(null);
  const [buy, setBuy] = useState(bought);
  const purchase = readPurchase(buy);
  const set = (i: number, patch: Partial<StockBatch>) =>
    setEdit((e) => e.map((r, k) => (k === i ? { ...r, issues: [], batch: { ...r.batch, ...patch } } : r)));

  const chosen = edit.filter((r) => r.include);
  const valid = (b: StockBatch) => /^\d{2}[A-Z]$/.test(b.series) && b.from >= 0 && b.to >= b.from && b.to <= 99999 && b.perNumber > 0 && /^\d{4}-\d{2}-\d{2}$/.test(b.drawDate);
  const bad = chosen.filter((r) => !valid(r.batch)).length;
  const flagged = edit.filter((r) => r.include && r.issues.length).length;

  if (!edit.length) {
    return (
      <div className="review">
        <p className="field__error">No ticket rows could be read. Try a sharper, flatter photo in good light, or type the rows in.</p>
        <button type="button" className="btn btn--primary" onClick={onCancel}>Try another photo</button>
      </div>
    );
  }

  const total = chosen.reduce((n, r) => n + (valid(r.batch) ? batchCount(r.batch) : 0), 0);

  return (
    <div className="rcheck" data-testid="receipt-review">
      <div className="rcheck__top">
        <h3>{edit.length} {edit.length === 1 ? "row" : "rows"} read</h3>
        <p>{flagged ? <><strong>{flagged} to check</strong> against the paper. Tap a row to fix it.</> : "Compare with the paper. Tap a row to fix it."}</p>
      </div>
      {unreadable.length ? <p className="field__error">{unreadable.length} more {unreadable.length === 1 ? "line" : "lines"} could not be read. Type {unreadable.length === 1 ? "it" : "them"} in after saving.</p> : null}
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
      <PurchaseBox value={buy} onChange={setBuy} tickets={chosen.reduce((n, r) => n + (valid(r.batch) ? batchCount(r.batch) * r.batch.perNumber : 0), 0)} />
      <div className="rcheck__save">
        <button type="button" className="btn btn--primary" disabled={!chosen.length || bad > 0 || typeof purchase === "string"} onClick={() => onSave(chosen.map((r) => ({ ...r.batch, qty: batchCount(r.batch) * r.batch.perNumber, ...(purchase && typeof purchase !== "string" ? { buy: purchase } : {}) })))} data-testid="review-save">
          {bad ? `Fix ${bad} ${bad === 1 ? "row" : "rows"} first` : `Save ${total.toLocaleString("en-IN")} ${total === 1 ? "number" : "numbers"}`}
        </button>
        <button type="button" className="btn" onClick={onCancel}>Try another photo</button>
      </div>
    </div>
  );
}
