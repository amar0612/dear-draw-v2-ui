import type { CSSProperties } from "react";
import { availableIn } from "../availability";
import type { StockBatch } from "../receipt";
import type { SellerProfile } from "../store";
import { RenameButton } from "./ShopName";
import { formatDrawDate } from "../../domain/time";
import { istDate } from "../draws";

const istHour = (ms: number) => new Date(ms + 5.5 * 3600_000).getUTCHours();
const greeting = (h: number) => (h < 4 || h >= 17 ? "Good evening" : h < 12 ? "Good morning" : "Good afternoon");
const pad = (n: number) => String(n).padStart(5, "0");

/** The inside of the shop: shelves, lamp, and the shopkeeper greeting with folded hands. Decorative. */
function Inside() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5230" /><stop offset="1" stopColor="#4a2618" /></linearGradient>
        <radialGradient id="sf-glow"><stop offset="0" stopColor="#ffe0a0" stopOpacity="0.85" /><stop offset="1" stopColor="#ffe0a0" stopOpacity="0" /></radialGradient>
        <linearGradient id="sf-counter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8683a" /><stop offset="1" stopColor="#5a301b" /></linearGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-wall)" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <path key={i} d={`M${i * 45} 0 V190`} stroke="#2e160d" strokeOpacity="0.35" />)}
      {/* shelves with ledgers and ticket books */}
      {[["16", "#c8553d"], ["250", "#1f6f6a"]].map(([x, c]) => (
        <g key={x} transform={`translate(${x} 92)`}>
          <rect y="34" width="94" height="6" rx="2" fill="#2e160d" />
          {[0, 14, 26, 42, 56, 72].map((v, i) => <rect key={v} x={v + 2} y={i % 2 ? 8 : 2} width={i % 3 ? 10 : 12} height={i % 2 ? 26 : 32} rx="1.5" fill={i % 3 === 0 ? c : i % 3 === 1 ? "#e3b04a" : "#f1e0b8"} />)}
        </g>
      ))}
      <circle cx="180" cy="50" r="120" fill="url(#sf-glow)" className="sf-lamp" />
      {/* shopkeeper */}
      <g className="sf-keeper">
        <path d="M128 176 C128 138 146 126 180 126 S232 138 232 176Z" fill="#f6efe0" />
        <path d="M144 176 C143 146 150 131 164 128 L180 152 L196 128 C210 131 217 146 216 176Z" fill="#1d2b52" />
        <path d="M166 127 L180 151 L194 127 L188 121 H172Z" fill="#fff" />
        <path d="M171 104 H189 V122 Q180 131 171 122Z" fill="#a9683f" />
        <ellipse cx="180" cy="90" rx="20" ry="24" fill="#bf7b4d" />
        <ellipse cx="160.500" cy="92" rx="3.500" ry="5.500" fill="#b06f43" /><ellipse cx="199.500" cy="92" rx="3.500" ry="5.500" fill="#b06f43" />
        <path d="M159 88 C156 62 172 58 184 60 C200 60 204 74 201 88 C198 78 192 74 184 75 C174 77 163 76 159 88Z" fill="#1c1414" />
        <g className="sf-eyes" fill="#1c1414"><ellipse cx="172" cy="90" rx="2" ry="2.500" /><ellipse cx="188" cy="90" rx="2" ry="2.500" /></g>
        <path d="M168 84 q4 -3 8 -1 M184 83 q4 -2 8 1" stroke="#1c1414" strokeWidth="1.600" fill="none" strokeLinecap="round" />
        <path d="M172 102 Q180 110 188 102 Q180 105 172 102Z" fill="#fff" stroke="#7a3d23" strokeWidth="0.800" />
        <path d="M131 170 C140 158 158 158 172 164 L172 176 H131Z M229 170 C220 158 202 158 188 164 L188 176 H229Z" fill="#e8dfca" />
        <path d="M180 136 C174 142 171 156 172 168 H188 C189 156 186 142 180 136Z" fill="#bf7b4d" /><path d="M180 138 V168" stroke="#8d5430" strokeWidth="1.400" />
        <path d="M207 146 h10" stroke="#e3b04a" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect y="168" width="360" height="22" fill="url(#sf-counter)" /><rect y="166" width="360" height="4" fill="#e3b04a" />
      {/* brass bell */}
      <g transform="translate(262 166)"><path d="M-15 0 C-15 -18 15 -18 15 0Z" fill="#f3cd6c" /><rect x="-18" y="-1" width="36" height="4" rx="2" fill="#9b6a1f" /><circle cy="-16" r="3" fill="#f3cd6c" /><path d="M-8 -4 C-8 -11 -4 -13 0 -13" stroke="#fff7d6" strokeWidth="1.600" fill="none" /></g>
      <g transform="translate(78 166)"><rect x="-28" y="-7" width="56" height="7" rx="2" fill="#7a1f2b" /><rect x="-24" y="-13" width="50" height="6" rx="2" fill="#1f6f6a" /><rect x="-26" y="-6" width="52" height="2" fill="#f1e0b8" /></g>
    </svg>
  );
}

/** Top of the seller desk: the seller's own shop. The shutter follows the live switch, and real stock hangs on the line. */
export function Shopfront({ seller, now, upcoming, openNumbers, note, onRename, onChange }: { seller: SellerProfile; now: number; upcoming: StockBatch[]; openNumbers: number; note: string | null; onRename: () => void; onChange: (patch: Partial<SellerProfile>) => void }) {
  const { sharing, loc } = seller;
  const h = istHour(now);
  const name = seller.name.trim();
  const allSold = upcoming.length > 0 && openNumbers === 0;
  const out = !!seller.outOfStock || allSold;
  const hanging = upcoming.flatMap((b) => { const n = availableIn(b)[0]; return n === undefined ? [] : [`${b.series} ${pad(n)}`]; }).slice(0, 3);
  const state = !sharing ? "Offline · hidden from customers" : out ? "Live · out of stock" : !loc ? "Live · set your location so customers can find you" : !upcoming.length ? "Live · add tickets for customers to find" : "Live · customers nearby can see you";
  return (
    <section className={`shopfront${sharing ? " is-open" : ""}`} data-sky={h >= 18 || h < 5 ? "night" : h >= 16 || h < 7 ? "dusk" : "day"} data-testid="shop-status" aria-labelledby="desk-title">
      <header>
        <p>Seller desk · {formatDrawDate(istDate(now), "short")}</p>
        <h1 id="desk-title">{greeting(h)}{name ? "," : ""} {name || "and welcome"}{name ? <RenameButton seller={seller} onClick={onRename} /> : null}</h1>
        {seller.nameRequest?.status === "waiting" ? <p className="shopfront__wait">New name “{seller.nameRequest.name}” is waiting for the admin</p> : seller.nameRequest ? <p className="shopfront__wait">The admin declined “{seller.nameRequest.name}”{seller.nameRequest.reason ? `: ${seller.nameRequest.reason}` : ""}</p> : null}
      </header>
      <div className="sf" aria-hidden="true">
        <div className="sf__sign"><span style={{ fontSize: `clamp(0.9375rem, ${Math.max(3.6, Math.min(7, 90 / Math.max(8, name.length || 9)))}vw, 1.75rem)` }}>{name || "Your shop"}</span></div>
        <div className="sf__awning">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</div>
        <div className="sf__window">
          <Inside />
          <div className="sf__line">
            {hanging.length ? hanging.map((n, i) => <span key={n} style={{ "--i": i } as CSSProperties}>{n}</span>) : <span className="is-empty">Your tickets hang here</span>}
          </div>
          {out ? <b className="sf__out">Sold out</b> : null}
          <div className="sf__shutter"><b>Closed</b></div>
        </div>
        <div className="sf__step" />
      </div>
      <div className="shopfront__control">
        <p role="status" className="shopfront__state"><i aria-hidden="true" />{state}</p>
        <div role="group" aria-label="Shop status">
          <button type="button" className="shop-switch" onClick={() => onChange({ sharing: !sharing })}>{sharing ? "Go offline" : "Go live"}</button>
          <button type="button" className="shop-switch shop-switch--soft" aria-pressed={out} disabled={allSold} onClick={() => onChange({ outOfStock: !seller.outOfStock })}>Out of stock</button>
        </div>
        {allSold ? <p>Every number for your next draws is sold or on hold. Add more to show as in stock.</p> : seller.outOfStock ? <p>Tap Out of stock again when you have tickets.</p> : null}
        {note ? <p className="field__error" role="status">{note}</p> : null}
      </div>
    </section>
  );
}
