import { useRef, useState } from "react";
import { Link } from "react-router";
import { IconCamera, IconMap, IconMic, IconPencil, IconStore } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { availableIn } from "../availability";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { ManualStock } from "../components/ManualStock";
import { ReceiptReview } from "../components/ReceiptReview";
import { VoiceFinder } from "../components/VoiceFinder";
import { drawInstant, nextDrawDate } from "../draws";
import { readReceiptImage, type OcrProgress } from "../ocr";
import { batchCount, parseReceipt, sampleReceipt, type ParsedReceipt, type StockBatch } from "../receipt";
import { premiumStore, RETENTION_DAYS, usePremium } from "../store";
import { DayFeed } from "../desk/DayFeed";
import { DayGuide, SetupSteps } from "../desk/Guide";
import { clearSample, isSample, loadSample } from "../desk/sample";
import { ShopCard } from "../desk/ShopCard";
import { Shopfront } from "../desk/Shopfront";
import { StockRack } from "../desk/StockRack";
import "../desk/desk.css";
import "../desk/paper.css";
import { CallRequests } from "../components/CallRequests";
import { useAutoOffline } from "../autoOffline";

type Tab = "scan" | "manual";

function saveBatches(add: StockBatch[]) {
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [...s.seller.batches, ...add] } }));
}

/** Brings a part of the page into view and puts the cursor in its first box when asked. */
function goTo(id: string, focus?: string) {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView?.({ block: "start", behavior: still ? "auto" : "smooth" });
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
}

/** An agency receipt being photographed. Decorative. */
function ReceiptArt() {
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

export function SellerPage() {
  const now = useNow(60_000).getTime();
  const state = usePremium();
  const { seller, calls } = state;
  const [tab, setTab] = useState<Tab>("scan");
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [paste, setPaste] = useState("");
  const [picking, setPicking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setProfile = (patch: Partial<typeof seller>) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, ...patch } }));
  const offlineNote = useAutoOffline();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setParsed(null);
    if (photo) URL.revokeObjectURL(photo);
    setPhoto(URL.createObjectURL(file));
    try {
      const text = await readReceiptImage(file, setProgress);
      setParsed(parseReceipt(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The receipt could not be read.");
    } finally {
      setProgress(null);
    }
  };

  const groups = new Map<string, StockBatch[]>();
  for (const b of [...seller.batches].sort((x, y) => x.drawDate.localeCompare(y.drawDate) || x.slot.localeCompare(y.slot) || x.from - y.from)) {
    const k = `${b.drawDate}|${b.slot}`;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const entries = [...groups.entries()];
  const upcoming = entries.filter(([k]) => { const [d = "", s = "1pm"] = k.split("|"); return drawInstant(d, s as StockBatch["slot"]) > now; });
  const past = entries.filter((e) => !upcoming.includes(e));
  const openNumbers = upcoming.reduce((n, [, bs]) => n + bs.reduce((m, b) => m + availableIn(b).length, 0), 0);

  const ready = !!seller.name.trim() && !!seller.loc && upcoming.length > 0 && seller.sharing;
  const sample = isSample(state);
  const empty = !seller.name && !seller.loc && !seller.batches.length;
  const toAdd = () => goTo("desk-sec-add");
  const stockNow = upcoming.flatMap(([, bs]) => bs);
  const allNow = stockNow.reduce((n, b) => n + batchCount(b), 0);
  const waiting = (calls ?? []).filter((c) => c.shopId === "own").length;

  return (
    <div className="premium-page desk">
      <DashboardTabs side="seller" />
      <Shopfront seller={seller} now={now} upcoming={stockNow} openNumbers={openNumbers} note={offlineNote.note} onChange={(patch) => { setProfile(patch); offlineNote.clear(); }} />
      {sample ? (
        <p className="desk__sample">This is a made-up sample shop. <button type="button" onClick={clearSample} data-testid="clear-sample">Clear it and start mine</button></p>
      ) : null}

      {ready ? null : (
        <SetupSteps
          onSample={empty ? loadSample : null}
          steps={[
            { title: "Name your shop", text: "Customers see this name on the map and on your board above.", done: !!seller.name.trim(), action: "Type the name", go: () => goTo("desk-sec-shop", "shop-name") },
            { title: "Put it on the map", text: "Tap your place on the map, or use your phone's location.", done: !!seller.loc, action: "Open the map", go: () => setPicking(true) },
            { title: "Add your tickets", text: "Photograph the agency receipt, or type the numbers in.", done: upcoming.length > 0, action: "Add tickets", go: toAdd },
            { title: "Go live", text: "Raise the shutter so customers nearby can find you.", done: seller.sharing && upcoming.length > 0, action: "Open the shop", go: () => setProfile({ sharing: true }) }
          ]}
        />
      )}

      <dl className="till" aria-label="Your counter now">
        <div><dt>Numbers left</dt><dd data-testid="open-numbers">{openNumbers}</dd></div>
        <div><dt>Sold out</dt><dd>{allNow - openNumbers}</dd></div>
        <div><dt>Calls waiting</dt><dd>{waiting}</dd></div>
      </dl>
      <nav className="quick" aria-label="Quick actions">
        <button type="button" onClick={toAdd}><IconCamera aria-hidden="true" />Add tickets</button>
        <button type="button" disabled={!stockNow.length} onClick={() => goTo("desk-sec-find")}><IconMic aria-hidden="true" />Sell a number</button>
        <button type="button" onClick={() => goTo("desk-sec-shop")}><IconStore aria-hidden="true" />My shop</button>
        <Link to="/premium/explore"><IconMap aria-hidden="true" />Customer view</Link>
      </nav>

      <CallRequests />
      <DayFeed batches={seller.batches} now={now} onAdd={toAdd} />
      <DayGuide open={!ready} />
      {seller.batches.length ? <VoiceFinder batches={seller.batches} now={now} /> : null}

      <section className="intake paper" id="desk-sec-add" data-jump aria-labelledby="add-title">
        <h2 id="add-title">Add tickets</h2>
        <div className="intake__tabs" role="tablist" aria-label="How to add">
          <button type="button" role="tab" aria-selected={tab === "scan"} onClick={() => setTab("scan")}><IconCamera aria-hidden="true" />Take a photo</button>
          <button type="button" role="tab" aria-selected={tab === "manual"} onClick={() => setTab("manual")}><IconPencil aria-hidden="true" />Type it in</button>
        </div>

        {tab === "scan" ? (
          parsed ? (
            <ReceiptReview
              rows={parsed.rows}
              unreadable={parsed.unreadable}
              onCancel={() => setParsed(null)}
              onSave={(b) => {
                saveBatches(b);
                setParsed(null);
              }}
            />
          ) : (
            <div className="scan">
              <input ref={fileRef} type="file" accept="image/*" className="visually-hidden" onChange={(e) => void onFile(e.target.files?.[0])} data-testid="receipt-file" />
              <button type="button" className="scan__drop" onClick={() => fileRef.current?.click()} disabled={!!progress}>
                {photo ? <img src={photo} alt="" className="scan__photo" /> : <ReceiptArt />}
                <span className="scan__title">{progress ? (progress.stage === "loading" ? "Getting the reader ready…" : `Reading receipt… ${Math.round(progress.share * 100)}%`) : "Take a photo of the receipt"}</span>
                <span>Every number is listed for you. The photo stays on your phone and is not kept.</span>
                {progress ? (
                  <span className="scan__bar" aria-hidden="true">
                    <i style={{ width: `${Math.round((progress.stage === "loading" ? 0.05 : progress.share) * 100)}%` }} />
                  </span>
                ) : null}
              </button>
              {error ? <p className="field__error">{error}</p> : null}
              <div className="scan__alt">
                <button type="button" className="btn" onClick={() => setParsed(parseReceipt(sampleReceipt((sl) => nextDrawDate(sl, Date.now()))))} data-testid="sample-receipt">
                  Try a sample
                </button>
                <details className="scan__paste">
                  <summary>Paste text</summary>
                  <textarea className="input" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="1  M5  14/12  78G  54650-699  250  1655.00" />
                  <button type="button" className="btn" disabled={!paste.trim()} onClick={() => setParsed(parseReceipt(paste))}>Read text</button>
                </details>
              </div>
              <ul className="codes" aria-label="Letters on the receipt">
                <li data-tone="sun"><b>M</b>1 PM</li>
                <li data-tone="dusk"><b>D</b>6 PM</li>
                <li data-tone="night"><b>E</b>8 PM</li>
              </ul>
              <p className="intake__note">We assume these letters mean these draws. You can change the draw on any row before saving.</p>
            </div>
          )
        ) : (
          <ManualStock onAdd={(b) => saveBatches([b])} />
        )}
      </section>

      <section className="racks" id="desk-sec-stock" data-jump aria-labelledby="stock-title">
        <h2 id="stock-title">Your tickets</h2>
        {upcoming.length ? <p className="sec-hint">Tap a bundle to see its numbers and mark what has sold.</p> : (
          <div className="racks__empty">
            <div className="racks__line" aria-hidden="true"><i /><i /><i /><i /></div>
            <p>Your next bundles will hang here.</p>
            <button type="button" className="btn btn--primary" onClick={toAdd}>Add tickets</button>
          </div>
        )}
        <StockRack groups={upcoming} />
        {past.length ? (
          <details className="stock-past">
            <summary>Past draws ({past.reduce((n, [, bs]) => n + bs.length, 0)} bundles)</summary>
            <StockRack groups={past} />
          </details>
        ) : null}
        <p className="card__meta">After a draw, its tickets are hidden from customers. They are deleted after {RETENTION_DAYS} days.</p>
      </section>
      <ShopCard seller={seller} picking={picking} onPicking={setPicking} onChange={setProfile} />

      <DemoNotice />
    </div>
  );
}
