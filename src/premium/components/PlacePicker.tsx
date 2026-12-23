import { useEffect, useMemo, useRef, useState } from "react";
import { IconCrosshair } from "../../components/icons";
import { distKm, formatKm, fromLngLat, WORLD_KM, type Pt } from "../geo";
import { gpsAllowed } from "../gpsAllowed";
import { DEMO_HOME, TOWNS } from "../world";
import { AreaMap } from "./AreaMap";
import { Sheet } from "./Sheet";

/** Some browsers never answer a location request (a blocked frame, a dismissed prompt), so stop waiting after this. */
const GIVE_UP_MS = 9000;
const NONE: ReadonlySet<string> = new Set();
const outside = (p: Pt) => p.x < 0 || p.x > WORLD_KM || p.y < 0 || p.y > WORLD_KM;

function nearTown(p: Pt): string {
  const [t] = [...TOWNS].sort((a, b) => distKm(a.loc, p) - distKm(b.loc, p));
  if (!t || outside(p)) return "Outside the Cooch Behar area";
  const km = distKm(t.loc, p);
  return km < t.radius ? `In ${t.name}` : `${formatKm(km)} from ${t.name}`;
}

/** The shop's place in words, for the shop card. */
export function PlaceName({ at }: { at: Pt }) {
  return <>{nearTown(at)}</>;
}

/** Opens straight on a map: tap it, use the phone's location, or start from a town, then confirm. */
export function PlacePicker({ start, name, onSave, onClose }: { start: Pt | null; name: string; onSave: (p: Pt) => void; onClose: () => void }) {
  const [pin, setPin] = useState<Pt | null>(start);
  const [jump, setJump] = useState<Pt | null>(null);
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Only the latest request may move the pin; an answer that comes after giving up is ignored. */
  const ask = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    ask.current += 1;
    if (timer.current) clearTimeout(timer.current);
  };
  useEffect(() => stop, []);

  function locate() {
    stop();
    if (!gpsAllowed()) return setNote("GPS is off in this preview. Choose your town, then tap the map.");
    if (!navigator.geolocation) return setNote("This browser can't share its location. Choose your town, then tap the map.");
    const mine = ask.current;
    const done = (text: string | null) => {
      stop();
      setFinding(false);
      setNote(text);
    };
    setFinding(true);
    setNote(null);
    timer.current = setTimeout(() => done("Your phone didn't share its location. Choose your town, then tap the map."), GIVE_UP_MS);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (mine !== ask.current) return;
        const p = fromLngLat(pos.coords.longitude, pos.coords.latitude);
        setPin(p);
        if (!outside(p)) setJump(p);
        done(outside(p) ? "Found you. You are outside this map's area, so the pin can't be shown, but you can still save it." : "Found you. Tap the map to move the pin.");
      },
      (e) => {
        if (mine !== ask.current) return;
        done(e.code === 1 ? "Location is blocked for this app. Choose your town, then tap the map." : "Couldn't find your location. Choose your town, then tap the map.");
      },
      { enableHighAccuracy: true, timeout: GIVE_UP_MS, maximumAge: 0 }
    );
  }

  const shops = useMemo(
    () => (pin ? [{ shop: { id: "own", name: name || "Your shop", phone: "", loc: pin, updatedMinutesAgo: 0, batches: [], own: true }, visible: true }] : []),
    [pin, name]
  );

  return (
    <Sheet
      title="Where is your shop?" onClose={onClose} testId="place-picker"
      foot={
        <>
          <p role="status">{finding ? "Finding you…" : note ?? (pin ? nearTown(pin) : "Tap the map where your shop is.")}</p>
          <button type="button" className="btn btn--primary btn--block" disabled={!pin} onClick={() => { if (pin) onSave(pin); }}>{pin ? "Put my shop here" : "Tap the map first"}</button>
        </>
      }
    >
      <div className="place">
        <button type="button" className="btn btn--block" onClick={locate} disabled={finding} data-testid="use-my-location">
          <IconCrosshair aria-hidden="true" /> {finding ? "Finding you…" : "Use my current location"}
        </button>
        <div className="place__towns" role="group" aria-label="Start from a town">
          {TOWNS.map((t) => (
            <button type="button" key={t.name} className="chip" onClick={() => { stop(); setFinding(false); setNote(`${t.name}. Now tap where your shop is.`); setJump({ ...t.loc }); }}>{t.name}</button>
          ))}
        </div>
        <AreaMap
          label="Map for placing your shop" focus={start ?? DEMO_HOME} jump={jump} shops={shops} zones={[]} showZones={false}
          home={null} unlocked={NONE} statePass={false} picking onPick={(p) => { stop(); setFinding(false); setPin(p); setNote(null); }}
        />
      </div>
    </Sheet>
  );
}
