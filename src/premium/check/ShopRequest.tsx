import { useState } from "react";
import { FIX, NO, WHY, type CheckAnswer, type PhotoKind, type ShopDetails } from "../../account/shopCheck";
import { IconCheck, IconClose, IconPin } from "../../components/icons";
import { AreaMap } from "../components/AreaMap";
import { PhotoViewer } from "../components/PhotoViewer";
import { PlaceName } from "../components/PlacePicker";
import { formatKm, fromLngLat } from "../geo";
import "./check.css";

const TITLE: Record<PhotoKind, string> = { owner_photo: "The owner", shop_photo: "The shop" };
const NONE: ReadonlySet<string> = new Set();

/** What the admin looks at: who, where, and the two photos taken for this request. */
export function ShopFacts({ d, photos, away, notes = [], onLook }: { onLook?: (kind: PhotoKind) => void; d: ShopDetails; photos: { kind: PhotoKind; src: string | null }[]; away: number | null; notes?: string[] }) {
  const [map, setMap] = useState(false);
  const [big, setBig] = useState<PhotoKind | null>(null);
  const shown = photos.find((p) => p.kind === big)?.src;
  const loc = fromLngLat(d.lng, d.lat);
  return (
    <div className="chk-facts">
      <dl><div><dt>Owner</dt><dd>{d.owner_name}</dd></div><div><dt>Address</dt><dd>{d.address}, {d.locality}, {d.district}, {d.state} {d.pincode}</dd></div></dl>
      <div className="chk-facts__photos">{photos.map((p) => <figure key={p.kind}>{p.src ? <button type="button" onClick={() => { setBig(p.kind); onLook?.(p.kind); }} data-testid={`look-${p.kind}`}><img src={p.src} alt={`${TITLE[p.kind]}, sent by the seller`} /></button> : <span>Loading…</span>}<figcaption>{TITLE[p.kind]}</figcaption></figure>)}</div>
      {big && shown ? <PhotoViewer src={shown} title={TITLE[big]} onClose={() => setBig(null)} /> : null}
      <ul className="adm__checks">
        {away === null ? <li><b aria-label="Look at this">!</b>The phone did not say where the photo was taken</li>
          : <li data-ok={away <= 200 || undefined}>{away <= 200 ? <IconCheck aria-label="Fine" /> : <b aria-label="Look at this">!</b>}Shop photo taken {formatKm(away / 1000)} from the pin</li>}
        {notes.map((n) => <li key={n}><b aria-label="Look at this">!</b>{n}</li>)}
      </ul>
      <button type="button" className="btn" aria-expanded={map} onClick={() => setMap(!map)}><IconPin aria-hidden="true" /> {map ? "Hide the map" : <>See it on the map: <PlaceName at={loc} /></>}</button>
      {map ? <div className="chk-facts__map"><AreaMap label="Where the shop says it is" focus={loc} jump={null} shops={[{ shop: { id: "own", name: d.name, phone: "", loc, updatedMinutesAgo: 0, batches: [], own: true }, visible: true }]} zones={[]} showZones={false} home={null} unlocked={NONE} statePass={false} /></div> : null}
    </div>
  );
}

/** Yes, send it back for a correction, or no. The reason is one the seller is shown in plain words. */
export function CheckDecide({ busy, locked, onAnswer }: { /** The checks are not done yet. */ locked?: boolean; busy?: boolean; onAnswer: (answer: CheckAnswer, reason?: string) => void }) {
  const [ask, setAsk] = useState<"ask" | "decline" | null>(null);
  if (ask) return (
    <div className="adm__why">
      <p>{ask === "ask" ? "What must the seller correct?" : "Why is the answer no?"}</p>
      <div className="chips">{(ask === "ask" ? FIX : NO).map((r) => <button type="button" className="chip" key={r} disabled={busy} onClick={() => onAnswer(ask, r)} data-testid={`why-${r}`}>{WHY[r]?.admin}</button>)}</div>
      <button type="button" className="btn" onClick={() => setAsk(null)}>Go back</button>
    </div>
  );
  return (
    <div className="adm__do chk-do">
      <button type="button" className="btn adm__yes" disabled={busy || locked} onClick={() => onAnswer("approve")}><IconCheck aria-hidden="true" /> Approve</button>
      <button type="button" className="btn" disabled={busy} onClick={() => setAsk("ask")} data-testid="ask-fix">Ask to correct</button>
      <button type="button" className="btn" disabled={busy} onClick={() => setAsk("decline")}><IconClose aria-hidden="true" /> Decline</button>
    </div>
  );
}
