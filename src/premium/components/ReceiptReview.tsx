import { useState } from "react";
import { IconCheck } from "../../components/icons";
import { batchCount, SLOT_LABEL, type DrawSlot, type ParsedRow, type StockBatch } from "../receipt";
import { SLOTS } from "../draws";

interface EditRow {
  include: boolean;
  batch: StockBatch;
  issues: string[];
}

const PER = [5, 10, 25, 30, 50, 100, 150, 200, 250];

/** The seller checks every row read from the receipt before it is saved. */
export function ReceiptReview({ rows, unreadable, onSave, onCancel }: { rows: ParsedRow[]; unreadable: string[]; onSave: (b: StockBatch[]) => void; onCancel: () => void }) {
  const [edit, setEdit] = useState<EditRow[]>(() => rows.filter((r) => r.batch).map((r) => ({ include: true, batch: r.batch as StockBatch, issues: r.issues })));
  const set = (i: number, patch: Partial<StockBatch>) =>
    setEdit((e) => e.map((r, k) => (k === i ? { ...r, issues: [], batch: { ...r.batch, ...patch } } : r)));

  const chosen = edit.filter((r) => r.include);
  const valid = (b: StockBatch) => /^\d{2}[A-Z]$/.test(b.series) && b.from >= 0 && b.to >= b.from && b.to <= 99999 && b.perNumber > 0 && /^\d{4}-\d{2}-\d{2}$/.test(b.drawDate);
  const bad = chosen.filter((r) => !valid(r.batch)).length;
  const flagged = edit.filter((r) => r.issues.length).length;

  if (!edit.length) {
    return (
      <div className="review">
        <p className="field__error">No ticket rows could be read. Try a sharper, flatter photo in good light, or type the rows in.</p>
        <button type="button" className="btn" onClick={onCancel}>Back</button>
      </div>
    );
  }

  return (
    <div className="review" data-testid="receipt-review">
      <p className="review__summary">
        Read <strong>{edit.length}</strong> ticket rows{flagged ? <> · <span className="review__flag">{flagged} to check</span></> : null}. Only these rows are kept; names, PAN and phone numbers on the receipt are ignored.
      </p>
      {unreadable.length ? <p className="field__error">{unreadable.length} more lines looked like tickets but could not be read. Add them by hand.</p> : null}
      <div className="review__rows">
        {edit.map((r, i) => {
          const b = r.batch;
          const n = b.to >= b.from ? batchCount(b) : 0;
          return (
            <div key={b.id} className={`review-row${r.issues.length ? " has-issue" : ""}${r.include ? "" : " is-off"}${valid(b) ? "" : " is-invalid"}`} data-testid="review-row">
              <label className="review-row__inc">
                <input type="checkbox" checked={r.include} onChange={(e) => setEdit((x) => x.map((y, k) => (k === i ? { ...y, include: e.target.checked } : y)))} />
                <span className="visually-hidden">Include row {i + 1}</span>
              </label>
              <select className="input review-row__slot" aria-label="Draw" value={b.slot} onChange={(e) => set(i, { slot: e.target.value as DrawSlot, code: `${e.target.value === "1pm" ? "M" : e.target.value === "6pm" ? "D" : "E"}${b.code.slice(1)}` })}>
                {SLOTS.map((s) => (
                  <option key={s} value={s}>{SLOT_LABEL[s].replace("Dear ", "")}</option>
                ))}
              </select>
              <input className="input review-row__date" type="date" aria-label="Draw date" value={b.drawDate} onChange={(e) => set(i, { drawDate: e.target.value })} />
              <input className="input review-row__series" aria-label="Series" maxLength={3} value={b.series} onChange={(e) => set(i, { series: e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "") })} />
              <input className="input review-row__from" aria-label="From" inputMode="numeric" maxLength={5} value={String(b.from).padStart(5, "0")} onChange={(e) => set(i, { from: Number(e.target.value.replace(/\D/g, "")) })} />
              <input className="input review-row__to" aria-label="To" inputMode="numeric" maxLength={5} value={String(b.to).padStart(5, "0")} onChange={(e) => set(i, { to: Number(e.target.value.replace(/\D/g, "")) })} />
              <select className="input review-row__per" aria-label="Tickets per number" value={b.perNumber} onChange={(e) => set(i, { perNumber: Number(e.target.value) })}>
                {[...new Set([...PER, b.perNumber])].sort((x, y) => x - y).map((p) => (
                  <option key={p} value={p}>× {p}</option>
                ))}
              </select>
              <span className="review-row__total">{n} nos · {n * b.perNumber} tickets</span>
              {r.issues.length ? <p className="review-row__issue">{r.issues.join(" · ")}</p> : null}
            </div>
          );
        })}
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn btn--primary" disabled={!chosen.length || bad > 0} onClick={() => onSave(chosen.map((r) => ({ ...r.batch, qty: batchCount(r.batch) * r.batch.perNumber })))} data-testid="review-save">
          <IconCheck aria-hidden="true" /> Save {chosen.length} {chosen.length === 1 ? "row" : "rows"}
        </button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
      {bad ? <p className="field__error">{bad} selected {bad === 1 ? "row has" : "rows have"} a value that is not valid. Fix or untick {bad === 1 ? "it" : "them"}.</p> : null}
    </div>
  );
}
