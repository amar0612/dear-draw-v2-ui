import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { IconCrosshair, IconMinus, IconPlus } from "../../components/icons";
import { FREE_RADIUS_KM, WORLD_KM, type Pt } from "../geo";
import { TOWNS, type Shop } from "../world";
import type { Zone } from "../zones";

export interface MapShop {
  shop: Shop;
  visible: boolean;
  /** Has the searched number. */
  hit?: boolean;
}

const ZOOMS = [1, 2, 4, 8, 16, 32];

/** A stable offset so a locked shop's dot never gives away its exact spot. */
function blurOffset(id: string): Pt {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { x: ((h & 0xff) / 255 - 0.5) * 1.6, y: (((h >> 8) & 0xff) / 255 - 0.5) * 1.6 };
}

const townAt = (i: number): Pt => TOWNS[i]?.loc ?? { x: 0, y: 0 };
const ROADS: [Pt, Pt][] = [
  [townAt(0), townAt(1)],
  [townAt(0), townAt(2)],
  [townAt(0), townAt(7)],
  [townAt(7), townAt(3)],
  [townAt(3), townAt(4)],
  [townAt(4), townAt(5)],
  [townAt(1), townAt(6)]
];

/** A few drawn streets inside a town, so there is something to aim at. Not real streets. */
function streets(c: Pt, r: number): string {
  const out: string[] = [];
  for (const k of [-0.6, -0.2, 0.25, 0.65]) {
    const h = r * Math.sqrt(1 - k * k);
    out.push(`M${c.x + k * r} ${c.y - h}V${c.y + h}`, `M${c.x - h} ${c.y + k * r}H${c.x + h}`);
  }
  return out.join("");
}

export function DemoMap({
  shops,
  zones,
  home,
  unlocked,
  statePass,
  selectedShop,
  selectedZone,
  picking = false,
  showZones = true,
  onSelectShop,
  onSelectZone,
  onPick,
  label,
  focus = null,
  jump = null
}: {
  shops: MapShop[];
  zones: Zone[];
  home: Pt | null;
  unlocked: ReadonlySet<string>;
  statePass: boolean;
  selectedShop?: string | null;
  selectedZone?: string | null;
  picking?: boolean;
  showZones?: boolean;
  onSelectShop?: (id: string) => void;
  onSelectZone?: (id: string) => void;
  onPick?: (p: Pt) => void;
  label: string;
  /** Where to open when there is no customer position (the seller's shop). */
  focus?: Pt | null;
  /** Moves the map here each time a new point is given. */
  jump?: Pt | null;
}) {
  const uid = useId().replace(/:/g, "");
  const [zoom, setZoom] = useState(home ? 4 : focus ? 8 : 1);
  const [center, setCenter] = useState<Pt>(home ?? focus ?? { x: WORLD_KM / 2, y: WORLD_KM / 2 });
  const [jumped, setJumped] = useState(jump);
  if (jump !== jumped) {
    setJumped(jump);
    if (jump) { setCenter(jump); setZoom(16); }
  }
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; c: Pt; moved: boolean } | null>(null);

  const span = WORLD_KM / zoom;
  const clamp = (c: Pt): Pt => ({
    x: Math.min(WORLD_KM - span / 2, Math.max(span / 2, c.x)),
    y: Math.min(WORLD_KM - span / 2, Math.max(span / 2, c.y))
  });
  const c = clamp(center);
  const vb = { x: c.x - span / 2, y: c.y - span / 2 };
  const s = span / 30;

  const toWorld = (clientX: number, clientY: number): Pt | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, c, moved: false };
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    const svg = svgRef.current;
    if (!d || !svg) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 6) return;
    if (!d.moved) svg.setPointerCapture?.(e.pointerId);
    d.moved = true;
    const kmPerPx = span / svg.getBoundingClientRect().width;
    setCenter(clamp({ x: d.c.x - dx * kmPerPx, y: d.c.y - dy * kmPerPx }));
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    const target = e.target as Element;
    const shopEl = target.closest<SVGElement>("[data-shop]");
    if (shopEl && !picking) {
      onSelectShop?.(shopEl.dataset.shop ?? "");
      return;
    }
    const p = toWorld(e.clientX, e.clientY);
    if (!p) return;
    if (picking) {
      onPick?.({ x: Math.min(WORLD_KM, Math.max(0, p.x)), y: Math.min(WORLD_KM, Math.max(0, p.y)) });
      return;
    }
    const zoneEl = target.closest<SVGElement>("[data-zone]");
    if (zoneEl) onSelectZone?.(zoneEl.dataset.zone ?? "");
  };

  const zoomTo = (z: number, at?: Pt) => {
    setZoom(z);
    if (at) setCenter(at);
  };

  const onShopKey = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectShop?.(id);
    }
  };

  const zi = ZOOMS.indexOf(zoom);

  return (
    <div className={`demo-map${picking ? " is-picking" : ""}`}>
      <svg
        ref={svgRef}
        className="demo-map__svg"
        viewBox={`${vb.x} ${vb.y} ${span} ${span}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={label}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <defs>
          <pattern id={`${uid}-grid`} width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M5 0H0V5" fill="none" stroke="rgb(60 90 70 / 0.12)" strokeWidth={0.05 * s} />
          </pattern>
          <pattern id={`${uid}-hatch`} width={1.2 * s} height={1.2 * s} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d={`M0 0V${1.2 * s}`} stroke="rgb(60 70 90 / 0.22)" strokeWidth={0.35 * s} />
          </pattern>
          <radialGradient id={`${uid}-fog`}>
            <stop offset="0" stopColor="rgb(214 180 108 / 0.55)" />
            <stop offset="1" stopColor="rgb(214 180 108 / 0)" />
          </radialGradient>
          <radialGradient id={`${uid}-free`}>
            <stop offset="0.7" stopColor="rgb(98 211 230 / 0.02)" />
            <stop offset="1" stopColor="rgb(98 211 230 / 0.14)" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width={WORLD_KM} height={WORLD_KM} fill="#e9eedd" />
        <rect x="0" y="0" width={WORLD_KM} height={WORLD_KM} fill={`url(#${uid}-grid)`} />
        <path className="demo-map__river" d="M68 -2 C 72 12, 73 22, 73.5 30 S 77 46, 74 62" strokeWidth={0.9} />
        {ROADS.map(([a, b], i) => (
          <line key={i} className="demo-map__road" x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={0.16 * s} />
        ))}

        {TOWNS.map((t) => (
          <g key={t.name} className="demo-map__streets">
            <circle cx={t.loc.x} cy={t.loc.y} r={t.radius} />
            <path d={streets(t.loc, t.radius)} />
          </g>
        ))}

        {showZones
          ? zones.map((z) => {
              const open = statePass || unlocked.has(z.id);
              return (
                <g key={z.id} data-zone={z.id} className={`demo-map__zone${open ? " is-open" : ""}${selectedZone === z.id ? " is-selected" : ""}`}>
                  <rect x={z.x} y={z.y} width={z.size} height={z.size} fill={open ? "rgb(98 211 230 / 0.05)" : `url(#${uid}-hatch)`} strokeWidth={(selectedZone === z.id ? 0.16 : 0.06) * s} />
                  {z.size / span > 0.1 ? (
                    <text x={z.x + 0.5 * s} y={z.y + 1.2 * s} fontSize={0.9 * s} className="demo-map__zone-label">
                      {z.id}
                    </text>
                  ) : null}
                </g>
              );
            })
          : null}

        {TOWNS.map((t) => (
          <text key={t.name} x={t.loc.x} y={t.loc.y - t.radius - 0.6 * s} fontSize={1.05 * s} textAnchor="middle" className="demo-map__town">
            {t.name}
          </text>
        ))}

        {home ? (
          <g className="demo-map__free">
            <circle cx={home.x} cy={home.y} r={FREE_RADIUS_KM} fill={`url(#${uid}-free)`} stroke="rgb(14 143 166 / 0.85)" strokeWidth={0.08 * s} strokeDasharray={`${0.5 * s} ${0.35 * s}`} />
          </g>
        ) : null}

        {shops
          .filter((m) => !m.visible)
          .map(({ shop }) => {
            const o = blurOffset(shop.id);
            return <circle key={shop.id} className="demo-map__fog" cx={shop.loc.x + o.x} cy={shop.loc.y + o.y} r={0.9 * s} fill={`url(#${uid}-fog)`} />;
          })}

        {shops
          .filter((m) => m.visible)
          .map(({ shop, hit }) => (
            <g
              key={shop.id}
              data-shop={shop.id}
              className={`demo-map__shop${hit ? " is-hit" : ""}${shop.own ? " is-own" : ""}${selectedShop === shop.id ? " is-selected" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={`${shop.name}${hit ? ", has your number" : ""}`}
              onKeyDown={(e) => onShopKey(e, shop.id)}
            >
              <circle cx={shop.loc.x} cy={shop.loc.y} r={0.9 * s} fill="transparent" />
              {hit ? <circle className="demo-map__hit-ring" cx={shop.loc.x} cy={shop.loc.y} r={0.75 * s} strokeWidth={0.1 * s} /> : null}
              {shop.own ? (
                <g transform={`translate(${shop.loc.x} ${shop.loc.y}) scale(${0.11 * s})`} className="demo-map__flag">
                  <ellipse rx="7" ry="2.6" fill="#000" opacity="0.3" />
                  <path d="M0 0 C-4 -10 -13 -15 -13 -26 A13 13 0 0 1 13 -26 C13 -15 4 -10 0 0Z" fill="#c3291d" stroke="#fff" strokeWidth="2" />
                  <path d="M-7 -21 V-28 H7 V-21Z M-8 -28 L-6 -33 H6 L8 -28Z" fill="#fff" />
                </g>
              ) : <circle className="demo-map__pin" cx={shop.loc.x} cy={shop.loc.y} r={0.34 * s} strokeWidth={0.1 * s} />}
            </g>
          ))}

        {home ? (
          <g className="demo-map__me">
            <circle className="demo-map__me-pulse" cx={home.x} cy={home.y} r={0.9 * s} />
            <circle cx={home.x} cy={home.y} r={0.42 * s} fill="#62d3e6" stroke="#fff" strokeWidth={0.12 * s} />
          </g>
        ) : null}
      </svg>

      <div className="demo-map__tools">
        <button type="button" className="demo-map__btn" aria-label="Zoom in" disabled={zi >= ZOOMS.length - 1} onClick={() => zoomTo(ZOOMS[zi + 1] ?? zoom)}>
          <IconPlus />
        </button>
        <button type="button" className="demo-map__btn" aria-label="Zoom out" disabled={zi <= 0} onClick={() => zoomTo(ZOOMS[zi - 1] ?? zoom)}>
          <IconMinus />
        </button>
        {home ? (
          <button type="button" className="demo-map__btn" aria-label="Centre on my location" onClick={() => zoomTo(Math.max(zoom, 2), home)}>
            <IconCrosshair />
          </button>
        ) : null}
      </div>
      <p className="demo-map__scale" aria-hidden="true">
        {Math.round(span)} km across
      </p>
    </div>
  );
}
