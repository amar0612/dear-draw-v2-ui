import { useEffect, useRef, useState, type CSSProperties } from "react";
import { IconCheck, IconMic, IconSearch, IconUndo } from "../../components/icons";
import { drawInstant } from "../draws";
import { HAPTIC_SOLD, haptic } from "../haptics";
import { premiumStore } from "../store";
import { SLOT_LABEL, type StockBatch } from "../receipt";
import { parseSpoken } from "../voice";
import { useTilt } from "../tilt";
import { findInStock, nearestInStock, type Hit } from "../sellerFind";

const pad = (n: number) => String(n).padStart(5, "0");

/** Minimal typing for the browser speech API, which TypeScript's DOM types leave out. */
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type RecognitionCtor = new () => Recognition;

function speechCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function toggleSold(batchId: string, num: number) {
  premiumStore().update((s) => ({
    ...s,
    seller: {
      ...s.seller,
      batches: s.seller.batches.map((b) => (b.id !== batchId ? b : { ...b, sold: b.sold.includes(num) ? b.sold.filter((k) => k !== num) : [...b.sold, num] }))
    }
  }));
}

function BigNumber({ hit, sold }: { hit: Hit; sold: boolean }) {
  const digits = pad(hit.num).split("");
  const tilt = useTilt(12);
  return (
    <div className={`big-num tilt${sold ? " is-sold" : ""}`} aria-label={`${hit.batch.series} ${pad(hit.num)}`} {...tilt}>
      <span className="big-num__series">{hit.batch.series}</span>
      <span className="big-num__digits" aria-hidden="true">
        {digits.map((d, i) => (
          <span key={`${hit.batch.id}-${hit.num}-${i}`} className="big-num__d" style={{ "--i": i } as CSSProperties}>
            {d}
          </span>
        ))}
      </span>
      {sold ? <span className="big-num__stamp">Sold</span> : null}
    </div>
  );
}

function Spotlight({ hit, now }: { hit: Hit; now: number }) {
  const sold = hit.batch.sold.includes(hit.num);
  const [pulse, setPulse] = useState(0);
  const past = drawInstant(hit.batch.drawDate, hit.batch.slot) <= now;
  return (
    <div className={`spotlight-num${sold ? " is-sold" : ""}`} data-testid="voice-hit">
      <BigNumber hit={hit} sold={sold} />
      <div className="spotlight-num__side">
        <p className="hud-label">{SLOT_LABEL[hit.batch.slot]} · {hit.batch.drawDate}</p>
        <p className="spotlight-num__state">{sold ? "Marked sold" : `In stock · ${hit.batch.perNumber} ${hit.batch.perNumber === 1 ? "ticket" : "tickets"}`}</p>
        <p className="card__meta">From your {hit.batch.code} row {hit.batch.series} {pad(hit.batch.from)}–{pad(hit.batch.to)}</p>
        <button
          type="button"
          key={pulse}
          className={`btn sold-btn${sold ? " is-undo" : " btn--primary"}${pulse ? " is-pressed" : ""}`}
          disabled={past}
          onClick={() => {
            haptic(sold ? 12 : HAPTIC_SOLD);
            setPulse((p) => p + 1);
            toggleSold(hit.batch.id, hit.num);
          }}
          data-testid="mark-sold"
        >
          {sold ? <><IconUndo aria-hidden="true" /> Undo sold</> : <><IconCheck aria-hidden="true" /> Mark sold</>}
        </button>
        {past ? <p className="card__meta">This draw has happened.</p> : <p className="card__meta">Customers nearby see the change within seconds.</p>}
      </div>
    </div>
  );
}

/**
 * Seller's quick finder: press the mic, say the number the customer asks for,
 * and it jumps to that number in your stock, ready to mark sold.
 */
export function VoiceFinder({ batches, now }: { batches: StockBatch[]; now: number }) {
  const Ctor = speechCtor();
  const [query, setQuery] = useState("");
  const [heard, setHeard] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pick, setPick] = useState<{ batchId: string; num: number } | null>(null);
  const rec = useRef<Recognition | null>(null);
  useEffect(() => () => rec.current?.stop(), []);

  const upcoming = batches.filter((b) => drawInstant(b.drawDate, b.slot) > now);
  const parsed = parseSpoken(query);
  const hits = parsed ? findInStock(upcoming, parsed.digits, parsed.series) : [];
  const pickedBatch = pick ? upcoming.find((b) => b.id === pick.batchId) : undefined;
  const shown: Hit[] = pick && pickedBatch ? [{ batch: pickedBatch, num: pick.num }] : hits;
  const nearby = parsed && parsed.digits.length === 5 && hits.length === 0 && !pick ? nearestInStock(upcoming, Number(parsed.digits)) : [];

  const listen = () => {
    if (!Ctor) return;
    if (listening) { rec.current?.stop(); return; }
    setError(null);
    setPick(null);
    const r = new Ctor();
    r.lang = "en-IN";
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.continuous = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i]?.[0]?.transcript ?? "";
      setHeard(text);
      if (parseSpoken(text)) setQuery(text);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in the browser, or type the number." : "Didn't catch that. Try again, or type the number.");
    r.onend = () => setListening(false);
    rec.current = r;
    setListening(true);
    setHeard(null);
    try { r.start(); } catch { setListening(false); }
  };

  return (
    <section className="card hud voice-finder" id="desk-sec-find" data-jump aria-labelledby="voice-title">
      <p className="hud-label">Quick find</p>
      <div className="card__head">
        <h2 className="card__title" id="voice-title">Customer asking for a number?</h2>
        <span className="card__meta">Say it or type it. It jumps straight to that ticket.</span>
      </div>
      <div className="voice-finder__bar">
        <button
          type="button"
          className={`mic-btn${listening ? " is-listening" : ""}`}
          onClick={listen}
          disabled={!Ctor}
          aria-pressed={listening}
          aria-label={listening ? "Stop listening" : "Search by voice"}
          title={Ctor ? undefined : "Voice search is not available in this browser"}
          data-testid="voice-mic"
        >
          <span className="mic-btn__rings" aria-hidden="true"><i /><i /><i /></span>
          <IconMic />
        </button>
        <label className="voice-finder__input">
          <IconSearch aria-hidden="true" />
          <input
            className="input"
            inputMode="numeric"
            placeholder="e.g. 54660"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPick(null); }}
            aria-label="Number the customer wants"
            data-testid="voice-input"
          />
        </label>
      </div>
      {listening ? <p className="voice-finder__heard" aria-live="polite">Listening… {heard ? `“${heard}”` : "say the number"}</p> : heard ? <p className="voice-finder__heard">Heard “{heard}”</p> : null}
      {!Ctor ? <p className="card__meta">Voice search needs Chrome, Edge or Samsung Internet. You can still type the number.</p> : null}
      {error ? <p className="field__error">{error}</p> : null}

      {parsed ? (
        <div className="voice-finder__results" aria-live="polite">
          {shown.length ? (
            <>
              {shown.length > 1 ? <p className="hud-label">{shown.length} tickets match</p> : null}
              {shown.slice(0, 4).map((h) => <Spotlight key={`${h.batch.id}-${h.num}`} hit={h} now={now} />)}
            </>
          ) : (
            <div className="voice-finder__none" data-testid="voice-none">
              <p className="spotlight-num__state">{parsed.series ? `${parsed.series} ` : ""}{parsed.digits} is not in your stock</p>
              {nearby.length ? (
                <>
                  <p className="card__meta">Closest you have, within ±100:</p>
                  <div className="num-chips">
                    {nearby.map((h) => (
                      <button key={`${h.batch.id}-${h.num}`} type="button" className="num-chip is-near" onClick={() => setPick({ batchId: h.batch.id, num: h.num })}>
                        <small>{h.batch.series}</small> {pad(h.num)} <em>{h.num > Number(parsed.digits) ? "+" : "−"}{Math.abs(h.num - Number(parsed.digits))}</em>
                      </button>
                    ))}
                  </div>
                </>
              ) : <p className="card__meta">Nothing within ±100 either.</p>}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
