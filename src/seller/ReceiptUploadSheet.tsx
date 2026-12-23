import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { formatDrawDate } from "../domain/time";
import { formatRupees } from "../ledger/domain";
import { Sheet } from "../premium/components/Sheet";
import { readReceiptImage, type OcrProgress } from "../premium/ocr";
import { SERIES_COUNTS, SLOT_LABEL, type DrawSlot } from "../premium/receipt";
import { SLOTS } from "../premium/draws";
import type { Bundle } from "./domain";
import { pad5 } from "./domain";
import {
  amountStatus,
  bundlesFromReceipt,
  readReceiptText,
  receiptChecks,
  rowCode,
  rowErrors,
  rowNumbers,
  type Check,
  type ReceiptMeta,
  type ReviewRow
} from "./receiptImport";
import { shopLedgerStore } from "./store";

type Step = "pick" | "reading" | "review" | "confirm";

let counter = 0;
const newId = () => `rc${Date.now().toString(36)}${(counter++).toString(36)}`;

export function ReceiptUploadSheet({
  existing,
  sampleText,
  onClose,
  onAdded
}: {
  existing: Bundle[];
  /** Demo only: a synthetic receipt to try without a photo. */
  sampleText?: string;
  onClose: () => void;
  onAdded: (note: string) => void;
}) {
  const [step, setStep] = useState<Step>("pick");
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ReceiptMeta | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [unreadable, setUnreadable] = useState<string[]>([]);
  const last = existing[0];
  const [supplier, setSupplier] = useState("");
  const [rate, setRate] = useState("");
  const [sell, setSell] = useState(last ? String(last.sellPrice) : "");
  const [paid, setPaid] = useState<"now" | "credit">("now");
  const [checked, setChecked] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const top = useRef<HTMLSpanElement>(null);
  // Each step starts at the top of the sheet.
  useEffect(() => {
    // Newer browsers return a promise from scrollTo; never hand it to React as a cleanup.
    void top.current?.closest(".signed__body")?.scrollTo?.({ top: 0 });
  }, [step]);

  function load(text: string) {
    const r = readReceiptText(text);
    setMeta(r.meta);
    setRows(r.rows);
    setUnreadable(r.unreadable);
    setSupplier(r.meta.agency ?? "");
    setRate(r.meta.rate ? String(r.meta.rate) : "");
    setChecked(false);
    setStep("review");
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setStep("reading");
    try {
      load(await readReceiptImage(file, setProgress));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The receipt could not be read.");
      setStep("pick");
    } finally {
      setProgress(null);
    }
  }

  const rateNum = Number(rate);
  const metaNow: ReceiptMeta | null = meta ? { ...meta, rate: rate.trim() && rateNum > 0 ? rateNum : null } : null;
  const checks = useMemo(() => (metaNow ? receiptChecks(metaNow, rows, existing) : []), [metaNow?.rate, meta, rows, existing]); // eslint-disable-line react-hooks/exhaustive-deps
  const errors = checks.filter((c) => c.level === "error");
  const warns = checks.filter((c) => c.level === "warn").length + rows.filter((r) => r.notes.length).length;
  const totalQty = rows.reduce((a, r) => a + r.qty, 0);
  const cost = metaNow?.rate ? Math.round(totalQty * metaNow.rate * 100) / 100 : null;
  const sellOk = sell.trim() !== "" && Number(sell) >= 0 && Number.isFinite(Number(sell));
  const canContinue = !!metaNow && rows.length > 0 && errors.length === 0 && supplier.trim() !== "" && sellOk && (warns === 0 || checked);

  const patch = (key: string, p: Partial<ReviewRow>) =>
    setRows((rs) => {
      const next = rs.map((r) => (r.key === key ? { ...r, ...p, notes: [] } : r));
      // Drop "differs from another row" notes once rows of that set agree again.
      return next.map((r) => {
        const twins = next.filter((o) => rowCode(o) === rowCode(r) && o.series.slice(0, -1) === r.series.slice(0, -1));
        const agree = twins.every((o) => o.series === r.series);
        return agree && r.notes.some((n) => n.includes("differs from")) ? { ...r, notes: r.notes.filter((n) => !n.includes("differs from")) } : r;
      });
    });
  const remove = (key: string) => setRows((rs) => rs.filter((r) => r.key !== key));
  const addRow = () => {
    const sn = Math.max(0, ...rows.map((r) => r.sn)) + 1;
    const prev = rows[rows.length - 1];
    const key = `new-${newId()}`;
    setRows((rs) => [...rs, { key, sn, snGuessed: false, slot: prev?.slot ?? "1pm", date: prev?.date ?? meta?.date ?? "", series: "", perNumber: 5, from: 0, to: 0, qty: 0, amountRead: null, notes: [] }]);
    setEditing(key);
  };

  function save() {
    if (!metaNow) return;
    const built = bundlesFromReceipt(metaNow, rows, { supplier, rate, sellPrice: sell, paid });
    if (typeof built === "string") {
      setSaveErr(built);
      setStep("review");
      return;
    }
    const at = new Date().toISOString();
    shopLedgerStore().addBundles(built.map((b) => ({ ...b, id: newId(), unsold: {}, addedAt: at })));
    onAdded(`Added ${built.length} bundles, ${totalQty.toLocaleString("en-IN")} tickets${cost !== null ? `, cost ${formatRupees(cost)}` : ""}, from ${supplier.trim()}.`);
  }

  const bySlot = SLOTS.map((s) => ({ slot: s, rows: rows.filter((r) => r.slot === s) })).filter((g) => g.rows.length);
  const fid = useId();

  return (
    <Sheet plain
      title={step === "confirm" ? "Add to ledger?" : step === "review" ? "Check the rows" : "Upload agency receipt"}
      eyebrow={step === "confirm" ? "Step 3 of 3 · Confirm" : step === "review" ? "Step 2 of 3 · Check" : "Step 1 of 3 · Photo"}
      onClose={onClose}
      testId="sl-receipt"
    >
      <span ref={top} hidden />
      {step === "pick" ? (
        <div className="sl-form">
          <p className="card__meta">
            Take a clear photo of the whole receipt, flat and in good light. It is read on this phone; the photo is not uploaded or kept. You check every row before anything is added.
          </p>
          <ul className="sl-rc-legend">
            <li><b>M</b> = 1 PM · <b>D</b> = 6 PM · <b>E</b> = 8 PM</li>
            <li><b>5, 10, 30</b> tickets of each number · <b>501</b> = 50 · <b>502</b> = 100 · <b>504</b> = 200</li>
            <li>Cost per ticket from the <b>Rate</b> line; each row's amount is checked against qty × rate.</li>
          </ul>
          <label className="btn btn--primary btn--block sl-rc-file">
            Take photo or choose from gallery
            <input type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} data-testid="sl-rc-file" />
          </label>
          {sampleText ? (
            <button type="button" className="btn btn--ghost btn--block" onClick={() => load(sampleText)} data-testid="sl-rc-sample">
              Try a sample receipt (demo)
            </button>
          ) : null}
          {error ? <p className="field__error" role="alert">{error}</p> : null}
        </div>
      ) : null}

      {step === "reading" ? (
        <div className="sl-form" role="status" aria-live="polite">
          <p className="card__meta">{progress?.stage === "reading" ? `Reading the receipt… ${Math.round(progress.share * 100)}%` : "Getting the reader ready… (first time takes longer)"}</p>
          <progress className="sl-rc-progress" max={1} value={progress?.stage === "reading" ? progress.share : undefined} />
        </div>
      ) : null}

      {step === "review" && meta ? (
        <div className="sl-form">
          <p className="sl-hint">Compare with the paper receipt. Fix anything marked ✕, check anything marked ⚠, then add your selling price.</p>
          <ul className="sl-rc-checks" aria-label="Receipt checks" data-testid="sl-rc-checks">
            {checks.map((c) => (
              <CheckItem key={c.id} c={c} />
            ))}
          </ul>

          <div className="sl-form__grid">
            <Field label="Agency (supplier)" wide><input className="input" value={supplier} maxLength={40} onChange={(e) => setSupplier(e.target.value)} data-testid="sl-rc-supplier" /></Field>
            <Field label="Rate ₹/ticket"><input className="input sl-mono" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} data-testid="sl-rc-rate" /></Field>
            <Field label="Your sell ₹/ticket"><input className="input sl-mono" inputMode="decimal" value={sell} onChange={(e) => setSell(e.target.value)} data-testid="sl-rc-sell" /></Field>
            <p className="card__meta sl-wide">
              Receipt {meta.date ? formatDrawDate(meta.date, "short") : "date not read"}{meta.dcNo ? ` · DC No ${meta.dcNo}` : ""}
            </p>
            <div className="field sl-wide">
              <span className="field__label">Payment to agency</span>
              <div className="sl-seg" role="group" aria-label="Payment to agency">
                <button type="button" className="chip" aria-pressed={paid === "now"} onClick={() => setPaid("now")}>Paid</button>
                <button type="button" className="chip" aria-pressed={paid === "credit"} onClick={() => setPaid("credit")}>On credit</button>
              </div>
            </div>
          </div>

          {bySlot.map((g) => (
            <div key={g.slot} className="sl-group">
              <h3 className="sl-group__title">
                {SLOT_LABEL[g.slot]} <span>{g.rows.length} rows · {g.rows.reduce((a, r) => a + r.qty, 0).toLocaleString("en-IN")} tickets</span>
              </h3>
              <ul className="sl-list sl-rc-rows">
                {g.rows.map((r) => (
                  <li key={r.key}>
                    <RowItem r={r} rate={metaNow?.rate ?? null} open={editing === r.key} onToggle={() => setEditing(editing === r.key ? null : r.key)} onPatch={(p) => patch(r.key, p)} onRemove={() => remove(r.key)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button type="button" className="btn btn--ghost" onClick={addRow} data-testid="sl-rc-addrow">+ Add a missing row</button>
          {unreadable.length ? (
            <details className="card__meta">
              <summary>{unreadable.length} line{unreadable.length > 1 ? "s" : ""} could not be read</summary>
              <ul>{unreadable.map((u, i) => <li key={i} className="sl-mono">{u}</li>)}</ul>
            </details>
          ) : null}

          {warns > 0 ? (
            <label className="sl-rc-ack">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} data-testid="sl-rc-ack" />
              I checked the rows marked ⚠ against the paper receipt.
            </label>
          ) : null}
          {!sellOk ? <p className="card__meta">Enter your selling price per ticket.</p> : null}
          {saveErr ? <p className="field__error" id={`${fid}-err`} role="alert">{saveErr}</p> : null}
          <button type="button" className="btn btn--primary btn--block" disabled={!canContinue} onClick={() => { setSaveErr(null); setStep("confirm"); }} data-testid="sl-rc-next">
            {errors.length ? `Fix ${errors.length} problem${errors.length > 1 ? "s" : ""} first` : `Review ${rows.length} rows · ${totalQty.toLocaleString("en-IN")} tickets`}
          </button>
        </div>
      ) : null}

      {step === "confirm" && metaNow ? (
        <div className="sl-form" data-testid="sl-rc-confirm">
          <p className="sl-hint">Last check. Nothing is added until you tap Yes.</p>
          <dl className="sl-rc-sum">
            <div><dt>Agency</dt><dd>{supplier.trim()}</dd></div>
            {bySlot.map((g) => (
              <div key={g.slot}>
                <dt>{SLOT_LABEL[g.slot]} · {formatDrawDate(g.rows[0]?.date ?? "", "short")}</dt>
                <dd>{g.rows.length} bundles · {g.rows.reduce((a, r) => a + r.qty, 0).toLocaleString("en-IN")} tickets</dd>
              </div>
            ))}
            <div><dt>Total tickets</dt><dd className="sl-mono">{totalQty.toLocaleString("en-IN")}</dd></div>
            <div><dt>Cost at ₹{metaNow.rate}</dt><dd className="sl-mono">{cost !== null ? formatRupees(cost) : "—"}</dd></div>
            <div><dt>Selling at ₹{Number(sell)}</dt><dd><span className="sl-mono">{formatRupees(totalQty * Number(sell))}</span> if all sold</dd></div>
            <div><dt>Payment</dt><dd>{paid === "credit" ? "On credit: added to what you owe the agency" : "Paid"}</dd></div>
          </dl>
          <button type="button" className="btn btn--primary btn--block" onClick={save} data-testid="sl-rc-save">Yes, add to ledger</button>
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setStep("review")}>Back to rows</button>
        </div>
      ) : null}
    </Sheet>
  );
}

function CheckItem({ c }: { c: Check }) {
  const icon = c.level === "ok" ? "✓" : c.level === "warn" ? "⚠" : "✕";
  return (
    <li className={`sl-rc-check sl-rc-check--${c.level}`}>
      <span aria-hidden="true">{icon}</span>
      <span><span className="visually-hidden">{c.level === "ok" ? "OK: " : c.level === "warn" ? "Check: " : "Problem: "}</span>{c.text}</span>
    </li>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`field${wide ? " sl-wide" : ""}`}>
      <span className="field__label">{label}</span>
      {children}
    </label>
  );
}

function RowItem({ r, rate, open, onToggle, onPatch, onRemove }: { r: ReviewRow; rate: number | null; open: boolean; onToggle: () => void; onPatch: (p: Partial<ReviewRow>) => void; onRemove: () => void }) {
  const errs = rowErrors(r);
  const amt = amountStatus(r, rate);
  const flag = errs.length ? "error" : r.notes.length || r.snGuessed || amt === "differs" ? "warn" : "ok";
  const range = r.from === r.to ? pad5(r.from) : `${pad5(r.from)}–${pad5(r.to).slice(-3)}`;
  return (
    <div className={`sl-rc-row sl-rc-row--${flag}`} data-testid="sl-rc-row">
      <button type="button" className="sl-rc-row__head" onClick={onToggle} aria-expanded={open} aria-label={`SN ${r.sn}: ${rowCode(r)}, series ${r.series || "missing"}, ${range}, ${r.qty} tickets, ${flag === "ok" ? "OK" : flag === "warn" ? "check" : "problem"}. Edit`}>
        <span className="sl-rc-sn">{r.sn}</span>
        <span className="sl-mono">{rowCode(r)}</span>
        <span className="sl-mono">{r.series || "—"}</span>
        <span className="sl-mono">{range}</span>
        <span className="sl-mono sl-rc-qty">{r.qty}</span>
        <span aria-hidden="true">{flag === "ok" ? "✓" : flag === "warn" ? "⚠" : "✕"}</span>
      </button>
      {!open && (errs.length || r.notes.length || amt === "differs") ? (
        <p className="sl-rc-row__note">
          {[...errs, ...r.notes, ...(amt === "differs" && rate ? [`Amount read ${r.amountRead}, expected ${(r.qty * rate).toFixed(2)}`] : [])].join(" · ")}
        </p>
      ) : null}
      {open ? (
        <div className="sl-form__grid sl-rc-edit">
          <div className="field sl-wide">
            <span className="field__label">Draw</span>
            <div className="sl-seg" role="group" aria-label="Draw">
              {SLOTS.map((s: DrawSlot) => (
                <button key={s} type="button" className="chip" aria-pressed={r.slot === s} onClick={() => onPatch({ slot: s })}>{SLOT_LABEL[s].replace("Dear ", "")}</button>
              ))}
            </div>
          </div>
          <label className="field"><span className="field__label">Series</span><input className="input sl-mono" value={r.series} maxLength={4} autoCapitalize="characters" onChange={(e) => onPatch({ series: e.target.value.toUpperCase().trim() })} data-testid="sl-rc-series" /></label>
          <label className="field"><span className="field__label">Draw date</span><input className="input" type="date" value={r.date} onChange={(e) => onPatch({ date: e.target.value })} /></label>
          <label className="field"><span className="field__label">First number</span><input className="input sl-mono" inputMode="numeric" maxLength={5} value={r.from ? pad5(r.from) : ""} onChange={(e) => { const v = Number(e.target.value.replace(/\D/g, "")); onPatch({ from: v, to: Math.max(v, r.to) }); }} /></label>
          <label className="field"><span className="field__label">Last number</span><input className="input sl-mono" inputMode="numeric" maxLength={5} value={r.to ? pad5(r.to) : ""} onChange={(e) => onPatch({ to: Number(e.target.value.replace(/\D/g, "")) })} /></label>
          <div className="field sl-wide">
            <span className="field__label">Tickets of each number</span>
            <div className="sl-seg" role="group" aria-label="Tickets of each number">
              {SERIES_COUNTS.map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={r.perNumber === n} onClick={() => onPatch({ perNumber: n, qty: rowNumbers(r) * n })}>{n}</button>
              ))}
            </div>
          </div>
          <label className="field"><span className="field__label">Qty</span><input className="input sl-mono" inputMode="numeric" value={r.qty || ""} onChange={(e) => onPatch({ qty: Number(e.target.value.replace(/\D/g, "")) })} /></label>
          <p className="card__meta">{rowNumbers(r)} numbers × {r.perNumber} = {rowNumbers(r) * r.perNumber}</p>
          <div className="sl-actions sl-wide">
            <button type="button" className="btn" onClick={onToggle}>Done</button>
            <button type="button" className="btn btn--ghost" onClick={onRemove}>Remove row</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
