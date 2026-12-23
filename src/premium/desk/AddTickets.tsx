import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { IconCamera, IconCheck, IconPencil } from "../../components/icons";
import { ManualStock } from "../components/ManualStock";
import { ReceiptReview, type PaperTotal } from "../components/ReceiptReview";
import { Sheet } from "../components/Sheet";
import { nextDrawDate } from "../draws";
import { readReceiptImage, type OcrProgress } from "../ocr";
import { batchCount, mergeReads, parseReceipt, sampleReceipt, type ParsedReceipt, type StockBatch } from "../receipt";
import { premiumStore } from "../store";
import { readReceiptMeta } from "../../seller/receiptImport";
import { checkPhoto } from "../photoGuard";
import { lastPurchase, type PurchaseText } from "../purchase";

export type AddWay = "scan" | "manual";

const change = (fn: (b: StockBatch[]) => StockBatch[]) =>
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: fn(s.seller.batches) } }));

/** An agency receipt being photographed. Decorative. */
export function ReceiptArt() {
  return (
    <svg viewBox="0 0 260 150" className="receipt-art" aria-hidden="true">
      <g transform="rotate(-4 130 75)">
        <path d="M82 10 h96 v124 l-12 -8 -12 8 -12 -8 -12 8 -12 -8 -12 8 -12 -8 -12 8z" fill="#fffdf6" stroke="#cdb07a" />
        <path d="M104 26 h52" stroke="#6d1826" strokeWidth="6" strokeLinecap="round" />
        {[44, 58, 72, 86, 100].map((y, i) => <path key={y} d={`M94 ${y} h10 M112 ${y} h${i % 2 ? 26 : 32} M154 ${y} h14`} stroke="#b7a078" strokeWidth="4" strokeLinecap="round" />)}
      </g>
      <g stroke="#6d1826" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M44 34 V14 H66 M216 34 V14 H194 M44 116 V136 H66 M216 116 V136 H194" /></g>
      <rect className="receipt-art__beam" x="52" y="66" width="156" height="5" rx="2.5" fill="#17a366" />
    </svg>
  );
}

/** A typed ticket on the line. Decorative. */
export function TicketArt() {
  return (
    <svg viewBox="0 0 260 150" className="receipt-art" aria-hidden="true">
      <g transform="rotate(-5 130 75)">
        <path d="M30 38 H230 V62 a13 13 0 0 0 0 26 V112 H30 V88 a13 13 0 0 0 0 -26z" fill="#fffdf6" stroke="#cdb07a" strokeWidth="2" />
        <path d="M92 44 V106" stroke="#cdb07a" strokeWidth="3" strokeDasharray="6 6" />
        <g fill="#6d1826" fontFamily="var(--font-mono)" fontWeight="700"><text x="66" y="83" textAnchor="middle" fontSize="20">78G</text><text x="158" y="86" textAnchor="middle" fontSize="32">54650</text></g>
      </g>
      <path className="receipt-art__caret" d="M216 58 v34" stroke="#17a366" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Adding tickets, from a photo of the agency receipt or by typing them. */
export function AddTickets({ way, onClose }: { way: AddWay; onClose: () => void }) {
  const [tab, setTab] = useState<AddWay>(way);
  const [parsed, setParsed] = useState<(ParsedReceipt & { bought: PurchaseText; paper: PaperTotal }) | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [saved, setSaved] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const [sample, setSample] = useState(false);
  const show = (text: string, again?: string, made = false) => {
    setSample(made);
    setError(null);
    setSaved(null);
    // What the receipt does not say is taken from the last purchase.
    const { agency, rate, totalQty, totalAmount } = readReceiptMeta(text);
    const last = lastPurchase(premiumStore().get().seller.batches);
    setParsed({ ...(again ? mergeReads(parseReceipt(text), parseReceipt(again)) : parseReceipt(text)), paper: { tickets: totalQty, amount: totalAmount }, bought: { supplier: agency ?? last.supplier, price: rate ? String(rate) : last.price, paid: last.paid } });
  };
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSaved(null);
    setPhoto(null);
    try {
      // Checked before the phone opens it, even to show it.
      const safe = await checkPhoto(file);
      setPhoto(URL.createObjectURL(safe));
      const [text = "", again] = await readReceiptImage(safe, setProgress);
      show(text, again);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The receipt could not be read.");
    } finally {
      setProgress(null);
    }
  };
  // Rows read from a receipt are not saved yet: a stray tap outside must not lose them.
  const close = () => (parsed?.rows.length && !leaving ? setLeaving(true) : onClose());

  return (
    <Sheet title={parsed ? "Check the tickets" : "Add tickets"} onClose={close} top testId="add-tickets" foot={leaving && parsed ? (
      <div className="leave" role="alert">
        <p>These tickets are not saved yet.</p>
        <button type="button" className="btn btn--primary" onClick={() => setLeaving(false)}>Keep checking</button>
        <button type="button" className="btn" onClick={onClose}>Leave without saving</button>
      </div>
    ) : null}>
      <div className="intake paper">
        {parsed ? (
          <ReceiptReview photo={photo} sample={sample} rows={parsed.rows} unreadable={parsed.unreadable} bought={parsed.bought} paper={parsed.paper} onCancel={() => { setParsed(null); setLeaving(false); }} onSave={(b) => {
            change((x) => [...x, ...b]);
            setSaved(b.reduce((n, x) => n + batchCount(x), 0));
            setParsed(null);
            setLeaving(false);
          }} />
        ) : saved !== null ? (
          <div className="intake__done" role="status">
            <span aria-hidden="true"><IconCheck /></span>
            <h3>{saved.toLocaleString("en-IN")} {saved === 1 ? "number" : "numbers"} added</h3>
            <p>They are on your Tickets page now, and written in your ledger.</p>
            <button type="button" className="btn btn--primary" onClick={onClose}>Done</button>
            <Link className="btn" to="/premium/tickets">See my tickets</Link>
            <button type="button" className="btn" onClick={() => { setSaved(null); setPhoto(null); }}>Add more</button>
          </div>
        ) : (
          <>
            <div className="intake__tabs" role="tablist" aria-label="How to add">
              <button type="button" role="tab" aria-selected={tab === "scan"} onClick={() => setTab("scan")}><IconCamera aria-hidden="true" />Take a photo</button>
              <button type="button" role="tab" aria-selected={tab === "manual"} onClick={() => setTab("manual")}><IconPencil aria-hidden="true" />Type it in</button>
            </div>
            {tab === "manual" ? (
              <ManualStock existing={premiumStore().get().seller.batches} onAdd={(b) => change((x) => [...x, b])} onUndo={(id) => change((x) => x.filter((b) => b.id !== id))} />
            ) : (
              <div className="scan">
                <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} data-testid="receipt-file" />
                <button type="button" className="scan__drop" onClick={() => fileRef.current?.click()} disabled={!!progress}>
                  {photo ? <img src={photo} alt="" className="scan__photo" /> : <ReceiptArt />}
                  <span className="scan__title" role="status">{progress ? (progress.stage === "loading" ? "Getting the reader ready…" : `Reading receipt… ${Math.round(progress.share * 100)}%`) : photo ? "Take another photo" : "Take a photo of the receipt"}</span>
                  <span>{progress?.stage === "loading" ? "The first time can take a minute." : "Every number is listed for you. The photo stays on your phone and is not kept."}</span>
                  {progress ? (
                    <span className="scan__bar" aria-hidden="true">
                      <i style={{ width: `${Math.round((progress.stage === "loading" ? 0.05 : progress.share) * 100)}%` }} />
                    </span>
                  ) : null}
                </button>
                {error ? <p className="field__error" role="alert">{error}</p> : null}
                <div className="scan__alt">
                  <button type="button" className="btn" onClick={() => show(sampleReceipt((sl) => nextDrawDate(sl, Date.now())), undefined, true)} data-testid="sample-receipt">
                    See a sample
                  </button>
                  <details className="scan__paste">
                    <summary>Paste text</summary>
                    <textarea className="input" rows={5} maxLength={40000} aria-label="Receipt text" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="1  M5  14/12  78G  54650-699  250  1655.00" />
                    <button type="button" className="btn" disabled={!paste.trim()} onClick={() => { setPhoto(null); show(paste); }}>Read text</button>
                  </details>
                </div>
                <ul className="codes" aria-label="Letters on the receipt">
                  <li data-tone="sun"><b>M</b>1 PM</li>
                  <li data-tone="dusk"><b>D</b>6 PM</li>
                  <li data-tone="night"><b>E</b>8 PM</li>
                </ul>
                <p className="intake__note">We assume these letters mean these draws. You can change the draw on any row before saving.</p>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
