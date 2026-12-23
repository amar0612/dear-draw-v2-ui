import { useRef, useState } from "react";
import { Link } from "react-router";
import { IconCamera, IconMap, IconMic, IconPin, IconStore } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { availableIn } from "../availability";
import { AreaMap } from "../components/AreaMap";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { ManualStock } from "../components/ManualStock";
import { ReceiptReview } from "../components/ReceiptReview";
import { VoiceFinder } from "../components/VoiceFinder";
import { drawInstant, nextDrawDate } from "../draws";
import { readReceiptImage, type OcrProgress } from "../ocr";
import { batchCount, parseReceipt, sampleReceipt, type ParsedReceipt, type StockBatch } from "../receipt";
import { premiumStore, RETENTION_DAYS, usePremium } from "../store";
import { fromLngLat, WORLD_KM } from "../geo";
import { DayFeed } from "../desk/DayFeed";
import { DayGuide, SetupSteps } from "../desk/Guide";
import { clearSample, isSample, loadSample } from "../desk/sample";
import { Shopfront } from "../desk/Shopfront";
import { StockRack } from "../desk/StockRack";
import "../desk/desk.css";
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
  const [locNote, setLocNote] = useState<string | null>(null);
  const offlineNote = useAutoOffline();

  const useMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocNote("Location is not available in this browser. Tap the map instead.");
      return;
    }
    setLocNote("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = fromLngLat(pos.coords.longitude, pos.coords.latitude);
        setProfile({ loc: p });
        setPicking(false);
        const outside = p.x < 0 || p.x > WORLD_KM || p.y < 0 || p.y > WORLD_KM;
        setLocNote(outside ? "Shop set to where you are. That is outside the demo area around Cooch Behar, so the demo map may not show it." : "Shop set to where you are now.");
      },
      (e) => setLocNote(e.code === 1 ? "Location access was blocked. Allow it in the browser, or tap the map." : "Could not get your location. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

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
            { title: "Put it on the map", text: "Stand in your shop and tap Use my current location.", done: !!seller.loc, action: "Set the location", go: () => goTo("desk-sec-shop") },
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

      <section className="card hud" id="desk-sec-add" data-jump aria-labelledby="add-title">
        <div className="card__head">
          <h2 className="card__title" id="add-title">Add tickets</h2>
          <div className="chips" role="tablist" aria-label="How to add">
            <button type="button" role="tab" className="chip" aria-selected={tab === "scan"} aria-pressed={tab === "scan"} onClick={() => setTab("scan")}>Scan receipt</button>
            <button type="button" role="tab" className="chip" aria-selected={tab === "manual"} aria-pressed={tab === "manual"} onClick={() => setTab("manual")}>Type it in</button>
          </div>
        </div>
        <p className="sec-hint">Scan the agency receipt or type a bundle in. For money and profit, use the Shop ledger tab.</p>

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
                {photo ? <img src={photo} alt="" className="scan__photo" /> : <IconCamera aria-hidden="true" className="scan__icon" />}
                <span className="scan__title">{progress ? (progress.stage === "loading" ? "Getting the reader ready…" : `Reading receipt… ${Math.round(progress.share * 100)}%`) : "Take or choose a photo of the receipt"}</span>
                <span className="card__meta">Read on your phone. The photo is not uploaded or kept.</span>
                {progress ? (
                  <span className="scan__bar" aria-hidden="true">
                    <i style={{ width: `${Math.round((progress.stage === "loading" ? 0.05 : progress.share) * 100)}%` }} />
                  </span>
                ) : null}
              </button>
              {error ? <p className="field__error">{error}</p> : null}
              <div className="scan__alt">
                <button type="button" className="btn" onClick={() => setParsed(parseReceipt(sampleReceipt((sl) => nextDrawDate(sl, Date.now()))))} data-testid="sample-receipt">
                  Try a sample receipt
                </button>
                <details className="scan__paste">
                  <summary>Paste receipt text instead</summary>
                  <textarea className="input" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="1  M5  14/12  78G  54650-699  250  1655.00" />
                  <button type="button" className="btn" disabled={!paste.trim()} onClick={() => setParsed(parseReceipt(paste))}>Read text</button>
                </details>
              </div>
              <p className="card__meta">Assumed for now: M = Dear 1 PM, D = Dear 6 PM, E = Dear 8 PM. You can change the draw on each row before saving.</p>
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
            <p>No tickets for upcoming draws yet.</p>
            <button type="button" className="btn" onClick={toAdd}>Add tickets</button>
          </div>
        )}
        <StockRack groups={upcoming} />
        {past.length ? (
          <details className="stock-past">
            <summary>Past draws ({past.reduce((n, [, bs]) => n + bs.length, 0)} bundles)</summary>
            <StockRack groups={past} />
          </details>
        ) : null}
        <p className="card__meta">Tickets are hidden from customers once their draw has happened, and deleted after {RETENTION_DAYS} days.</p>
      </section>
      <section className="card hud" id="desk-sec-shop" data-jump aria-labelledby="shop-title">
        <h2 className="card__title" id="shop-title">
          Your shop
        </h2>
        <p className="sec-hint">Your shop name, the number customers' calls reach, and where your shop is on the map.</p>
        <div className="seller-profile">
          <label className="field">
            <span className="field__label">Shop name</span>
            <input className="input" maxLength={40} id="shop-name" placeholder="e.g. Lucky Centre" value={seller.name} onChange={(e) => setProfile({ name: e.target.value })} data-testid="shop-name" />
          </label>
          <label className="field">
            <span className="field__label">Phone for calls · never shown to customers</span>
            <input className="input" inputMode="tel" maxLength={15} placeholder="Your shop number" value={seller.phone} onChange={(e) => setProfile({ phone: e.target.value.replace(/[^\d +]/g, "") })} />
          </label>
        </div>
        <div className="seller-loc">
          <p className="card__meta">
            <IconPin className="inline-icon" aria-hidden="true" />{" "}
            {seller.loc ? "Location set on the demo map." : "Set your shop's location so customers can find you."}
          </p>
          <button type="button" className="chip" aria-pressed={picking} onClick={() => setPicking((p) => !p)} data-testid="pick-location">
            {picking ? "Tap the map where your shop is" : seller.loc ? "Move shop" : "Set location"}
          </button>
          <button type="button" className="chip" onClick={useMyLocation} data-testid="use-my-location">
            Use my current location
          </button>
        </div>
        {locNote ? <p className="card__meta" role="status">{locNote}</p> : null}
        {picking || seller.loc ? (
          <AreaMap
            label="Demo map for placing your shop"
            focus={seller.loc}
            shops={seller.loc ? [{ shop: { id: "own", name: seller.name || "Your shop", phone: "", loc: seller.loc, updatedMinutesAgo: 0, batches: [], own: true }, visible: true }] : []}
            zones={[]}
            showZones={false}
            home={null}
            unlocked={new Set()}
            statePass={false}
            picking={picking}
            onPick={(p) => {
              setProfile({ loc: p });
              setPicking(false);
            }}
          />
        ) : null}
      </section>

      <DemoNotice />
    </div>
  );
}
