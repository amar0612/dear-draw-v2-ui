import { useEffect, useRef, useState } from "react";
import type { PhotoKind } from "../../account/shopCheck";
import { Sheet } from "../components/Sheet";
import { SAMPLE_PHOTO } from "./samplePhotos";
import "./check.css";

const SAY: Record<PhotoKind, { title: string; text: string }> = {
  owner_photo: { title: "Photo of you", text: "Look at the camera. Your whole face must show." },
  shop_photo: { title: "Photo of your shop", text: "Stand outside, so the whole front and its sign show." }
};
/** Where the phone is, if it says so quickly. Used only for how far that is from the shop's pin. */
const whereNow = () => new Promise<{ lat: number; lng: number } | null>((done) => {
  if (!navigator.geolocation) return done(null);
  const t = setTimeout(() => done(null), 6000);
  navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); done({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => { clearTimeout(t); done(null); }, { enableHighAccuracy: true, timeout: 5500, maximumAge: 60_000 });
});

/** Takes one photo with the live camera. There is no way to choose an old file. Drawing it again leaves out hidden details such as GPS. */
export function Camera({ kind, practice, onTake, onClose }: { kind: PhotoKind; practice: boolean; onTake: (picture: string, at: { lat: number; lng: number } | null) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"opening" | "live" | "blocked">("opening");
  const [picture, setPicture] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const at = useRef<Promise<{ lat: number; lng: number } | null>>(Promise.resolve(null));

  useEffect(() => {
    if (picture) return;
    let stream: MediaStream | null = null;
    let gone = false;
    const media = navigator.mediaDevices as MediaDevices | undefined;
    const ask = media ? media.getUserMedia({ audio: false, video: { facingMode: kind === "owner_photo" ? "user" : "environment", width: { ideal: 1600 }, height: { ideal: 1200 } } }) : Promise.reject(new Error("no camera"));
    ask.then((s) => {
      if (gone) return s.getTracks().forEach((t) => t.stop());
      stream = s;
      if (video.current) { video.current.srcObject = s; void video.current.play().catch(() => undefined); }
      setState("live");
    }).catch(() => { if (!gone) setState("blocked"); });
    return () => { gone = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [kind, picture, turn]);

  const shoot = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    // The practice copy lives in this browser's small store.
    const scale = Math.min(1, (practice ? 640 : 1600) / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    setPicture(c.toDataURL("image/jpeg", practice ? 0.7 : 0.85));
    if (kind === "shop_photo") at.current = whereNow();
  };

  return (
    <Sheet title={SAY[kind].title} onClose={onClose} testId="check-camera">
      <div className="cam">
        <p>{state === "blocked" ? "The camera is blocked. Allow it for this app in your phone's settings, then try again." : SAY[kind].text}</p>
        {picture ? <img src={picture} alt="The photo you just took" /> : state === "blocked" ? null : <video ref={video} muted playsInline data-mirror={kind === "owner_photo" || undefined} aria-label="Live camera" />}
        {picture ? (
          <div className="cam__do"><button type="button" className="btn" onClick={() => { setPicture(null); setState("opening"); }}>Take again</button>
            <button type="button" className="btn btn--primary" onClick={() => void at.current.then((p) => onTake(picture, p))} data-testid="cam-use">Use this photo</button></div>
        ) : state === "blocked" ? <button type="button" className="btn btn--primary btn--block" onClick={() => { setState("opening"); setTurn(turn + 1); }}>Try again</button>
          : <button type="button" className="cam__shoot" disabled={state !== "live"} onClick={shoot} aria-label="Take the photo" data-testid="cam-shoot"><i /></button>}
        {practice && !picture ? <button type="button" className="btn btn--block" onClick={() => onTake(SAMPLE_PHOTO[kind], null)} data-testid="cam-sample">Use a sample picture (practice)</button> : null}
      </div>
    </Sheet>
  );
}
