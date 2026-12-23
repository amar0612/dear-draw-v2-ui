import { useState } from "react";
import { IconMinus, IconPlus, IconRefresh } from "../../components/icons";
import { Sheet } from "./Sheet";
import "./photoViewer.css";

/** One paper or photo, large. It can be made bigger, turned and moved about, to read small print. */
export function PhotoViewer({ src, title, onClose }: { src: string; title: string; onClose: () => void }) {
  const [size, setSize] = useState(1);
  const [turn, setTurn] = useState(0);
  return (
    <Sheet title={title} onClose={onClose} top testId="photo-viewer">
      <div className="pview">
        <div className="pview__box" tabIndex={0} role="group" aria-label="Move the photo to see the rest">
          <div style={{ width: `${size * 100}%` }}><img src={src} alt={title} style={{ transform: `rotate(${turn}deg)` }} /></div>
        </div>
        <div className="pview__do">
          <button type="button" className="btn" disabled={size <= 1} onClick={() => setSize(size - 0.75)} aria-label="Smaller"><IconMinus /></button>
          <button type="button" className="btn" disabled={size >= 4} onClick={() => setSize(size + 0.75)} aria-label="Bigger" data-testid="view-bigger"><IconPlus /></button>
          <button type="button" className="btn" onClick={() => setTurn(turn + 90)}><IconRefresh aria-hidden="true" /> Turn</button>
        </div>
      </div>
    </Sheet>
  );
}
