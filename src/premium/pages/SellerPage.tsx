import { useRef, useState } from "react";
import { Link } from "react-router";
import { PageHead } from "../../components/PageHead";
import { PageJump } from "../../components/PageJump";
import { IconCamera, IconMap, IconPin, IconStore, IconTrash } from "../../components/icons";
import { useNow } from "../../hooks/useNow";
import { availableIn } from "../availability";
import { AreaMap } from "../components/AreaMap";
import { DashboardTabs } from "../components/DashboardTabs";
import { DemoNotice } from "../components/DemoNotice";
import { ManualStock } from "../components/ManualStock";
import { ReceiptReview } from "../components/ReceiptReview";
import { VoiceFinder } from "../components/VoiceFinder";
import { haptic, HAPTIC_SOLD, HAPTIC_TAP } from "../haptics";
import { drawInstant, nextDrawDate } from "../draws";
import { readReceiptImage, type OcrProgress } from "../ocr";
import { batchCount, parseReceipt, sampleReceipt, SLOT_LABEL, type ParsedReceipt, type StockBatch } from "../receipt";
import { premiumStore, RETENTION_DAYS, usePremium } from "../store";
import { fromLngLat, WORLD_KM } from "../geo";
import { ShopStatus } from "../components/ShopStatus";
import { CallRequests } from "../components/CallRequests";
import { useAutoOffline } from "../autoOffline";

type Tab = "scan" | "manual";

function saveBatches(add: StockBatch[]) {
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [...s.seller.batches, ...add] } }));
}

function patchBatch(id: string, fn: (b: StockBatch) => StockBatch | null) {
  premiumStore().update((s) => ({
    ...s,
    seller: { ...s.seller, batches: s.seller.batches.flatMap((b) => (b.id === id ? (fn(b) ? [fn(b) as StockBatch] : []) : [b])) }
  }));
}

function BatchItem({ b, past }: { b: StockBatch; past: boolean }) {
  const [open, setOpen] = useState(false);
  const avail = availableIn(b).length;
  const sold = new Set(b.sold);
  const nums = Array.from({ length: batchCount(b) }, (_, i) => b.from + i);
  return (
    <li className={`stock-item${past ? " is-past" : ""}`} data-testid="stock-item">
      <div className="stock-item__head">
        <button type="button" className="stock-item__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="ticket-series">{b.series}</span>
          <span className="stock-item__range">
            {String(b.from).padStart(5, "0")}
            {b.to > b.from ? `–${String(b.to).padStart(5, "0")}` : ""}
          </span>
          <span className="stock-item__meta">
            {b.code} · {avail}/{batchCount(b)} available · {b.qty} tickets
          </span>
        </button>
        <button type="button" className="btn btn--ghost" aria-label={`Delete ${b.series} ${b.from}`} onClick={() => patchBatch(b.id, () => null)}>
          <IconTrash />
        </button>
      </div>
      {open ? (
        <div className="stock-item__nums">
          <p className="card__meta">Tap a number when it sells out. Tap again to undo.</p>
          <div className="num-chips">
            {nums.map((n) => (
              <button
                key={n}
                type="button"
                className={`num-chip${sold.has(n) ? " is-sold" : ""}`}
                aria-pressed={sold.has(n)}
                onClick={() => {
                  haptic(sold.has(n) ? HAPTIC_TAP : HAPTIC_SOLD);
                  patchBatch(b.id, (x) => ({ ...x, sold: sold.has(n) ? x.sold.filter((k) => k !== n) : [...x.sold, n] }));
                }}
              >
                {String(n).padStart(5, "0")}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function SellerPage() {
  const now = useNow(60_000).getTime();
  const { seller, calls } = usePremium();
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

  return (
    <div className="premium-page">
      <DemoNotice />
      <DashboardTabs side="seller" />
      <PageHead
        eyebrow="Premium · Seller"
        title="Seller desk"
        lede="Run your counter: go live, set up your shop, add stock and mark numbers as they sell. Customers nearby see your shop and which numbers you have."
        aside={
          <Link className="btn" to="/premium/explore">
            <IconMap aria-hidden="true" /> See it as a customer
          </Link>
        }
      />

      <PageJump
        items={[
          { id: "desk-sec-status", label: "Shop status" },
          ...((calls ?? []).some((c) => c.shopId === "own") ? [{ id: "desk-sec-calls", label: "Calls" }] : []),
          ...(seller.batches.length ? [{ id: "desk-sec-find", label: "Quick find" }] : []),
          { id: "desk-sec-shop", label: "Your shop" },
          { id: "desk-sec-add", label: "Add stock" },
          { id: "desk-sec-stock", label: "Your stock" }
        ]}
      />

      <ShopStatus sharing={seller.sharing} outOfStock={!!seller.outOfStock} hasUpcoming={upcoming.length > 0} openNumbers={openNumbers} note={offlineNote.note} onChange={(patch) => { setProfile(patch); offlineNote.clear(); }} />

      <CallRequests />

      {seller.batches.length ? <VoiceFinder batches={seller.batches} now={now} /> : null}

      <section className="card hud" id="desk-sec-shop" data-jump aria-labelledby="shop-title">
        <p className="hud-label">Profile</p>
        <h2 className="card__title" id="shop-title">
          <IconStore className="inline-icon" aria-hidden="true" /> Your shop
        </h2>
        <p className="sec-hint">Your shop name, the number customers' calls reach, and where your shop is on the map.</p>
        <div className="seller-profile">
          <label className="field">
            <span className="field__label">Shop name</span>
            <input className="input" maxLength={40} placeholder="e.g. Lucky Centre" value={seller.name} onChange={(e) => setProfile({ name: e.target.value })} data-testid="shop-name" />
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

      <section className="card hud" id="desk-sec-add" data-jump aria-labelledby="add-title">
        <p className="hud-label">Stock received</p>
        <div className="card__head">
          <h2 className="card__title" id="add-title">Add stock</h2>
          <div className="chips" role="tablist" aria-label="How to add">
            <button type="button" role="tab" className="chip" aria-selected={tab === "scan"} aria-pressed={tab === "scan"} onClick={() => setTab("scan")}>Scan receipt</button>
            <button type="button" role="tab" className="chip" aria-selected={tab === "manual"} aria-pressed={tab === "manual"} onClick={() => setTab("manual")}>Type it in</button>
          </div>
        </div>
        <p className="sec-hint">Scan the agency receipt or type a bundle in, so customers nearby see which numbers you have. For money and profit, use the Shop ledger tab.</p>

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

      <section className="section" id="desk-sec-stock" data-jump aria-labelledby="stock-title">
        <p className="hud-label">On sale</p>
        <div className="section__head">
          <h2 className="section__title" id="stock-title">Your stock</h2>
          <span className="card__meta" data-testid="open-numbers">{openNumbers} numbers available for upcoming draws</span>
        </div>
        <p className="sec-hint">Numbers you have for upcoming draws. Open a row and tap a number when it sells out, so customers don't come for it.</p>
        {upcoming.length === 0 ? <p className="card__meta">No stock for upcoming draws yet.</p> : null}
        {upcoming.map(([k, bs]) => {
          const [d = "", s = "1pm"] = k.split("|");
          return (
            <div key={k} className="stock-group">
              <p className="hud-label">{SLOT_LABEL[s as StockBatch["slot"]]} · {d}</p>
              <ul className="stock-list">{bs.map((b) => <BatchItem key={b.id} b={b} past={false} />)}</ul>
            </div>
          );
        })}
        {past.length ? (
          <details className="stock-past">
            <summary>Past draws ({past.reduce((n, [, bs]) => n + bs.length, 0)} rows) · deleted after {RETENTION_DAYS} days</summary>
            {past.map(([k, bs]) => {
              const [d = "", s = "1pm"] = k.split("|");
              return (
                <div key={k} className="stock-group">
                  <p className="hud-label">{SLOT_LABEL[s as StockBatch["slot"]]} · {d}</p>
                  <ul className="stock-list">{bs.map((b) => <BatchItem key={b.id} b={b} past />)}</ul>
                </div>
              );
            })}
          </details>
        ) : null}
        <p className="card__meta">Stock is hidden from customers once its draw has happened. Records are kept for {RETENTION_DAYS} days, then deleted.</p>
      </section>
    </div>
  );
}
