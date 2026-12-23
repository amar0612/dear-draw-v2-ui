import { useEffect, useRef, type PointerEvent } from "react";

const BRUSH = 21;
/** Share of the foil that has to go before the rest lifts by itself. */
const ENOUGH = 0.42;

function paint(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const c = canvas.getContext("2d", { willReadFrequently: true });
  if (!c) {
    canvas.style.background = "#d6b46c"; // no canvas here: the Reveal button still works
    return;
  }
  c.scale(ratio, ratio);
  const g = c.createLinearGradient(0, 0, width, height);
  for (const [stop, colour] of [[0, "#b98f3f"], [0.3, "#f3d998"], [0.5, "#cda450"], [0.72, "#f7e3ae"], [1, "#b78c3c"]] as const) g.addColorStop(stop, colour);
  c.fillStyle = g;
  c.fillRect(0, 0, width, height);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "rgb(90 60 10 / 0.2)";
  c.font = "15px sans-serif";
  for (let y = 14, row = 0; y < height; y += 26, row++) for (let x = row % 2 ? 30 : 14; x < width; x += 32) c.fillText("★", x, y);
  c.fillStyle = "#3a2607";
  c.font = '700 19px "Plus Jakarta Sans Variable", sans-serif';
  c.fillText("Scratch here", width / 2, height / 2);
}

/** Gold foil over its parent. It is rubbed off with a finger or the mouse; `onClear` runs once enough is gone. */
export function ScratchFoil({ onClear }: { onClear: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);

  useEffect(() => { if (ref.current) paint(ref.current); }, []);

  function rub(e: PointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget;
    const c = canvas.getContext("2d");
    if (!c) return;
    const r = canvas.getBoundingClientRect();
    const to = { x: e.clientX - r.left, y: e.clientY - r.top };
    const from = last.current ?? to;
    c.globalCompositeOperation = "destination-out";
    c.lineCap = "round";
    c.lineWidth = BRUSH * 2;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x + 0.01, to.y);
    c.stroke();
    last.current = to;
    if (++moves.current % 8 === 0 && cleared(canvas, c) > ENOUGH) onClear();
  }

  return (
    <canvas
      ref={ref} className="foil" aria-hidden="true" data-testid="foil"
      onPointerDown={(e) => { last.current = null; e.currentTarget.setPointerCapture?.(e.pointerId); rub(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") rub(e); }}
      onPointerUp={() => { last.current = null; }}
    />
  );
}

function cleared(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D): number {
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
  let gone = 0;
  let seen = 0;
  for (let i = 3; i < data.length; i += 4 * 37) { seen++; if (data[i] === 0) gone++; }
  return seen ? gone / seen : 0;
}
