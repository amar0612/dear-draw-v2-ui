import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { IconCrosshair, IconMinus, IconPlus } from "../../components/icons";
import { FREE_RADIUS_KM, WORLD_KM, type Pt } from "../geo";
import type { Shop } from "../world";
import type { Zone } from "../zones";
import { Mist, Scenery, TownNames } from "./mapScenery";
import { StallPin } from "./StallPin";
import "./drawn-map.css";

export interface MapShop {
  shop: Shop;
  visible: boolean;
  /** Has the searched number. */
  hit?: boolean;
  /** Numbers left for the draw being looked at. */
  left?: number;
}

const MIN = 1;
const MAX = 64;
/** From here on shops are drawn as stalls; further out they are dots. */
const STALLS_FROM = 13;
/** How close the map comes when the customer turns on location. */
const NEAR_HOME = 21;
const TAP_MS = 280;
/** How far a finger or the mouse may wander and still be a tap. */
const slop = (kind: string) => (kind === "mouse" ? 5 : 14);

/** A stable offset so a locked shop's dot never gives away its exact spot. */
function blurOffset(id: string): Pt {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { x: ((h & 0xff) / 255 - 0.5) * 1.6, y: (((h >> 8) & 0xff) / 255 - 0.5) * 1.6 };
}
const calm = () => typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface View { z: number; c: Pt }
/** Keeps the view inside the district and between the nearest and the furthest zoom. */
function hold({ z, c }: View): View {
  const zoom = Math.min(MAX, Math.max(MIN, z));
  const half = WORLD_KM / zoom / 2;
  const inside = (v: number) => Math.min(WORLD_KM - half, Math.max(half, v));
  return { z: zoom, c: { x: inside(c.x), y: inside(c.y) } };
}

const Shops = memo(function Shops({ shops, selected, onKey }: { shops: MapShop[]; selected: string | null; onKey: (e: KeyboardEvent, id: string) => void }) {
  const lit = shops.filter((m) => m.visible).sort((a, b) => a.shop.loc.y - b.shop.loc.y);
  // The one being looked at stands in front of its neighbours.
  const front = lit.find((m) => m.shop.id === selected);
  return (
    <>
      {shops.filter((m) => !m.visible).map(({ shop }) => {
        const o = blurOffset(shop.id);
        return <g key={shop.id} className="dm-hidden" style={{ transform: `translate(${shop.loc.x + o.x}px, ${shop.loc.y + o.y}px) scale(var(--px))` }}><circle r="7" /></g>;
      })}
      {[...lit.filter((m) => m !== front), ...(front ? [front] : [])].map(({ shop, hit, left }) => (
        <g
          key={shop.id} data-shop={shop.id} role="button" tabIndex={0}
          className={`demo-map__shop${hit ? " is-hit" : ""}${shop.own ? " is-own" : ""}${selected === shop.id ? " is-selected" : ""}`}
          aria-label={`${shop.name}${hit ? ", has your number" : ""}`}
          style={{ transform: `translate(${shop.loc.x}px, ${shop.loc.y}px) scale(var(--px))` }}
          onKeyDown={(e) => onKey(e, shop.id)}
        >
          <StallPin theme={shop.theme} own={!!shop.own} hit={!!hit} left={left} name={selected === shop.id || shop.own ? shop.name : null} />
        </g>
      ))}
    </>
  );
});

/**
 * The drawn map. One finger or the mouse moves it, two fingers zoom it around
 * the point between them, a double tap or the wheel zooms where it lands.
 */
export function DemoMap({ shops, zones, home, unlocked, statePass, selectedShop = null, selectedZone = null, picking = false, showZones = true, onSelectShop, onSelectZone, onPick, label, focus = null, jump = null, look = null, sky }: {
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
  /** Moves the map here, close up, each time a new point is given. */
  jump?: Pt | null;
  /** Brings this point to the middle without changing much else. */
  look?: Pt | null;
  sky?: "day" | "dusk" | "night";
}) {
  const uid = useId().replace(/:/g, "");
  const [view, setView] = useState<View>(() => hold({ z: home ? (calm() ? NEAR_HOME : 5) : focus ? 8 : 1, c: home ?? focus ?? { x: WORLD_KM / 2, y: WORLD_KM / 2 } }));
  const now = useRef(view);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 400, h: 400 });
  const long = Math.max(size.w, size.h);
  const anim = useRef(0);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  /** What the fingers held when they last changed: the map point under them and how far apart they were. */
  const grip = useRef<{ at: Pt; apart: number; z: number; x: number; y: number; moved: boolean } | null>(null);
  /**
   * A tapped shop opens on the click that follows the lifted finger, never
   * before it: the click would land on the pop-up and close it again. A long
   * press sends no click, so it opens a moment later by itself.
   */
  const pressed = useRef<{ id: string; wait: number } | null>(null);
  const tap = useRef<{ t: number; x: number; y: number; wait: number } | null>(null);

  const go = useCallback((v: View) => { now.current = hold(v); setView(now.current); }, []);
  const glide = useCallback((to: View, ms = 420) => {
    cancelAnimationFrame(anim.current);
    const end = hold(to);
    if (calm()) { go(end); return; }
    const from = now.current;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      const e = 1 - Math.pow(1 - k, 3);
      go({ z: from.z * Math.pow(end.z / from.z, e), c: { x: from.c.x + (end.c.x - from.c.x) * e, y: from.c.y + (end.c.y - from.c.y) * e } });
      if (k < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [go]);
  useEffect(() => () => { cancelAnimationFrame(anim.current); clearTimeout(tap.current?.wait); clearTimeout(pressed.current?.wait); }, []);

  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const read = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) setSize({ w: r.width, h: r.height }); };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Arriving: the map comes down from the sky to where the customer stands.
  const opened = useRef(home);
  useEffect(() => { if (opened.current) glide({ z: NEAR_HOME, c: opened.current }, 1500); }, [glide]);
  useEffect(() => { if (jump) glide({ z: 24, c: jump }, 700); }, [jump, glide]);
  useEffect(() => { if (look) glide({ z: Math.max(now.current.z, NEAR_HOME), c: look }, 500); }, [look, glide]);

  /** The point on the map under a point on the screen, and the reverse sum used while zooming. */
  const box = () => svgRef.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 400, 400);
  const kmPerPx = (z: number, r: DOMRect) => WORLD_KM / z / (Math.max(r.width, r.height) || 400);
  const under = (x: number, y: number): Pt => {
    const r = box();
    const k = kmPerPx(now.current.z, r);
    return { x: now.current.c.x + (x - r.left - r.width / 2) * k, y: now.current.c.y + (y - r.top - r.height / 2) * k };
  };
  /** The view that puts a map point under a screen point at a zoom. */
  const keep = (at: Pt, x: number, y: number, zoom: number): View => {
    const z = Math.min(MAX, Math.max(MIN, zoom));
    const r = box();
    const k = kmPerPx(z, r);
    return { z, c: { x: at.x - (x - r.left - r.width / 2) * k, y: at.y - (y - r.top - r.height / 2) * k } };
  };

  const hands = () => {
    const f = [...fingers.current.values()];
    const [a, b] = f;
    if (!a) return null;
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, apart: 0 };
  };
  const take = (moved: boolean) => {
    const h = hands();
    grip.current = h ? { at: under(h.x, h.y), apart: h.apart, z: now.current.z, x: h.x, y: h.y, moved } : null;
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    cancelAnimationFrame(anim.current);
    if (fingers.current.size >= 2) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    take(fingers.current.size > 1);
    if (fingers.current.size > 1) for (const id of fingers.current.keys()) svgRef.current?.setPointerCapture?.(id);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const g = grip.current;
    if (!g || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const h = hands();
    if (!h) return;
    if (!g.moved) {
      if (Math.hypot(h.x - g.x, h.y - g.y) < slop(e.pointerType)) return;
      g.moved = true;
      svgRef.current?.setPointerCapture?.(e.pointerId);
    }
    go(keep(g.at, h.x, h.y, g.apart > 10 && h.apart ? g.z * (h.apart / g.apart) : g.z));
  };
  /** Where stalls stand close together, the one whose middle is nearest the finger. */
  const nearestShop = (x: number, y: number): string | null => {
    const r = box();
    const k = kmPerPx(now.current.z, r);
    const mid = now.current.z >= STALLS_FROM ? 12 : 0;
    let best: { id: string; d: number } | null = null;
    for (const { shop, visible } of shops) {
      if (!visible) continue;
      const d = Math.hypot(r.left + r.width / 2 + (shop.loc.x - now.current.c.x) / k - x, r.top + r.height / 2 + (shop.loc.y - now.current.c.y) / k - mid - y);
      if (d < 26 && (!best || d < best.d)) best = { id: shop.id, d };
    }
    return best?.id ?? null;
  };
  const openPressed = () => {
    const p = pressed.current;
    if (!p) return;
    clearTimeout(p.wait);
    pressed.current = null;
    onSelectShop?.(p.id);
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const g = grip.current;
    if (!fingers.current.delete(e.pointerId)) return;
    take(true);
    if (!g || g.moved || fingers.current.size) return;
    const target = e.target as Element;
    const shopEl = target.closest<SVGElement>("[data-shop]");
    const shopId = shopEl ? nearestShop(e.clientX, e.clientY) ?? shopEl.dataset.shop ?? "" : "";
    if (shopEl && !picking) { pressed.current = { id: shopId, wait: window.setTimeout(openPressed, 400) }; return; }
    const at = under(e.clientX, e.clientY);
    if (picking) { onPick?.({ x: Math.min(WORLD_KM, Math.max(0, at.x)), y: Math.min(WORLD_KM, Math.max(0, at.y)) }); return; }
    const last = tap.current;
    clearTimeout(last?.wait);
    if (last && e.timeStamp - last.t < TAP_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
      tap.current = null;
      glide(keep(at, e.clientX, e.clientY, now.current.z * 2.2));
      return;
    }
    // A zone waits a moment, in case this is the first half of a double tap.
    const zone = target.closest<SVGElement>("[data-zone]")?.dataset.zone;
    tap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY, wait: zone ? window.setTimeout(() => onSelectZone?.(zone), TAP_MS) : 0 };
  };
  const onCancel = (e: PointerEvent<SVGSVGElement>) => { fingers.current.delete(e.pointerId); take(true); };

  // React listens to the wheel passively, which would scroll the page as well.
  const wheel = useRef<(e: WheelEvent) => void>(() => undefined);
  useEffect(() => {
    wheel.current = (e) => {
      e.preventDefault();
      cancelAnimationFrame(anim.current);
      const by = Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 18 : e.deltaY));
      go(keep(under(e.clientX, e.clientY), e.clientX, e.clientY, now.current.z * Math.exp(-by * (e.ctrlKey ? 0.012 : 0.0045))));
    };
  });
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const on = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, []);

  const select = useRef(onSelectShop);
  useEffect(() => { select.current = onSelectShop; });
  const onKey = useCallback((e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select.current?.(id); }
  }, []);

  const span = WORLD_KM / view.z;
  const px = span / long;
  const names = useMemo(() => zones.filter((z) => !statePass && !unlocked.has(z.id)), [zones, statePass, unlocked]);
  return (
    <div className={`demo-map dm${picking ? " is-picking" : ""}`} data-sky={sky} data-close={view.z >= STALLS_FROM || undefined} data-far={view.z < 5 || undefined}>
      <svg
        ref={svgRef} className="demo-map__svg" role="img" aria-label={label}
        viewBox={`${view.c.x - span / 2} ${view.c.y - span / 2} ${span} ${span}`} preserveAspectRatio="xMidYMid slice"
        style={{ "--px": px } as CSSProperties}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onClick={openPressed}
      >
        <Scenery />
        {showZones ? <Mist id={uid} zones={zones} unlocked={unlocked} statePass={statePass} selected={selectedZone} home={home} radius={FREE_RADIUS_KM} /> : null}
        {showZones ? names.filter((z) => z.size / px > 92).map((z) => (
          <g key={z.id} className="dm-lock" style={{ transform: `translate(${z.x + z.size / 2}px, ${z.y + z.size / 2}px) scale(var(--px))` }}>
            <path d="M-5-9v-3a5 5 0 0 1 10 0v3" fill="none" strokeWidth="2.200" /><rect x="-8" y="-9" width="16" height="12" rx="3" /><text y="18" textAnchor="middle" fontSize="11">{z.shopCount} {z.shopCount === 1 ? "shop" : "shops"}</text>
          </g>
        )) : null}
        <TownNames />
        {home ? (
          <g className="dm-me" style={{ transform: `translate(${home.x}px, ${home.y}px) scale(var(--px))` }}>
            <circle className="dm-me__ring" r="22" /><circle r="9" fill="#fff" /><circle r="6" className="dm-me__dot" />
          </g>
        ) : null}
        <Shops shops={shops} selected={selectedShop} onKey={onKey} />
      </svg>
      <div className="demo-map__tools">
        <button type="button" className="demo-map__btn" aria-label="Zoom in" disabled={view.z >= MAX * 0.99} onClick={() => glide({ z: now.current.z * 2, c: now.current.c })}><IconPlus /></button>
        <button type="button" className="demo-map__btn" aria-label="Zoom out" disabled={view.z <= MIN * 1.01} onClick={() => glide({ z: now.current.z / 2, c: now.current.c })}><IconMinus /></button>
        {home ? <button type="button" className="demo-map__btn" aria-label="Centre on my location" onClick={() => glide({ z: NEAR_HOME, c: home }, 700)}><IconCrosshair /></button> : null}
      </div>
    </div>
  );
}
