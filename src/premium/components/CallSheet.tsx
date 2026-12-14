import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconPhone } from "../../components/icons";
import { haptic } from "../haptics";

type Stage = "connecting" | "ringing" | "connected" | "ended";

const MicOff = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 11.5 5.3M19 11a7 7 0 0 1-.4 2.3M12 18v3M3 3l18 18" /></svg>
);
const Speaker = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>
);

/**
 * An in-app call between a customer and a shop. Neither side sees the
 * other's phone number. In this demo no call is placed: the screen shows how
 * it would look, and says so.
 */
export function CallSheet({ name, subtitle, onClose }: { name: string; subtitle: string; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>("connecting");
  const [secs, setSecs] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const endRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    endRef.current?.focus();
    const a = setTimeout(() => setStage("ringing"), 1200);
    const b = setTimeout(() => { setStage("connected"); haptic([20, 40, 20]); }, 4200);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  useEffect(() => {
    if (stage !== "connected") return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stage]);
  const end = () => {
    if (stage === "ended") return;
    haptic(30);
    setStage("ended");
    setTimeout(onClose, 900);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") end(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const status =
    stage === "connecting" ? "Connecting through Dear Draw…" : stage === "ringing" ? "Ringing…" : stage === "ended" ? "Call ended" : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return createPortal(
    <div className={`call-screen is-${stage}`} role="dialog" aria-modal="true" aria-label={`Call with ${name}`} data-testid="call-screen">
      <p className="call-screen__demo">Demo call · no real call is made and no number is shared</p>
      <div className="call-screen__who">
        <div className="call-screen__avatar" aria-hidden="true">
          <i /><i /><i />
          <span>{name.trim().charAt(0).toUpperCase() || "?"}</span>
        </div>
        <h2 className="call-screen__name">{name}</h2>
        <p className="call-screen__sub">{subtitle}</p>
        <p className="call-screen__status" aria-live="polite">{status}</p>
      </div>
      <div className="call-screen__controls">
        <button type="button" className="call-btn" aria-pressed={muted} onClick={() => setMuted((m) => !m)} disabled={stage !== "connected"}>
          <MicOff /><span>{muted ? "Unmute" : "Mute"}</span>
        </button>
        <button ref={endRef} type="button" className="call-btn call-btn--end" onClick={end} data-testid="call-end">
          <IconPhone /><span>End</span>
        </button>
        <button type="button" className="call-btn" aria-pressed={speaker} onClick={() => setSpeaker((s) => !s)} disabled={stage !== "connected"}>
          <Speaker /><span>Speaker</span>
        </button>
      </div>
      <p className="call-screen__privacy">Your number stays private. Calls go through the app.</p>
    </div>,
    document.body
  );
}
