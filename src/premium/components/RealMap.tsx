import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, Marker, StyleSpecification } from "maplibre-gl";
import { loadManifest, packLoader, packStyle } from "../mapPack";
import type { Feature, FeatureCollection } from "geojson";
import { IconCrosshair, IconMinus, IconPlus } from "../../components/icons";
import { areaBounds, circleRing, fromLngLat, FREE_RADIUS_KM, toLngLat, WORLD_KM, type Pt } from "../geo";
import type { Zone } from "../zones";
import type { MapShop } from "./DemoMap";
import { AWNING } from "../storefront/themes";

/** Free vector map tiles from OpenFreeMap (OpenStreetMap data): no key, no account. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/** The same little stalls as on the drawn map, one picture per store front theme. */
async function addStalls(m: MlMap) {
  await Promise.all(Object.entries(AWNING).map(async ([theme, [a, b]]) => {
    const stripes = [0, 1, 2, 3, 4].map((i) => `<path d="M${6 + i * 10.4} 8h10.4l0 14a5.200 5.200 0 0 1-10.400 0z" fill="${i % 2 ? b : a}"/>`).join("");
    const img = new Image(64, 60);
    img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="60"><path d="M11 20h42v34H11z" fill="#fff8e8" stroke="#fff" stroke-width="3"/><path d="M11 20h42v12H11z" fill="#3c2a1e" opacity=".25"/><path d="M11 44h42v10H11z" fill="${a}"/><path d="M6 8h52v20H6z" fill="none" stroke="#fff" stroke-width="4"/>${stripes}</svg>`)}`;
    await img.decode();
    if (!m.hasImage(`stall-${theme}`)) m.addImage(`stall-${theme}`, img, { pixelRatio: 2 });
  }));
}

function blurOffset(id: string): Pt {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { x: ((h & 0xff) / 255 - 0.5) * 1.6, y: (((h >> 8) & 0xff) / 255 - 0.5) * 1.6 };
}

type FC = FeatureCollection;
const fc = (features: Feature[]): FC => ({ type: "FeatureCollection", features });

function shopsData(shops: MapShop[], selected: string | null | undefined): FC {
  return fc(
    shops.map(({ shop, visible, hit }) => {
      const o = visible ? { x: 0, y: 0 } : blurOffset(shop.id);
      return {
        type: "Feature",
        properties: { id: shop.id, visible: visible ? 1 : 0, hit: hit ? 1 : 0, stall: `stall-${shop.theme && AWNING[shop.theme] ? shop.theme : "basic"}`, own: shop.own ? 1 : 0, selected: shop.id === selected ? 1 : 0, name: visible ? shop.name : "" },
        geometry: { type: "Point", coordinates: toLngLat({ x: shop.loc.x + o.x, y: shop.loc.y + o.y }) }
      };
    })
  );
}

function zonesData(zones: Zone[], unlocked: ReadonlySet<string>, statePass: boolean, selected: string | null | undefined): FC {
  return fc(
    zones.map((z) => ({
      type: "Feature",
      properties: { id: z.id, open: statePass || unlocked.has(z.id) ? 1 : 0, selected: z.id === selected ? 1 : 0 },
      geometry: {
        type: "Polygon",
        coordinates: [[toLngLat({ x: z.x, y: z.y }), toLngLat({ x: z.x + z.size, y: z.y }), toLngLat({ x: z.x + z.size, y: z.y + z.size }), toLngLat({ x: z.x, y: z.y + z.size }), toLngLat({ x: z.x, y: z.y })]]
      }
    }))
  );
}

function circleData(home: Pt | null): FC {
  return fc(home ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circleRing(home, FREE_RADIUS_KM)] } }] : []);
}

/**
 * Clear, colour-coded roads on top of the street map: every road from the
 * highways to the smallest lanes, and footpaths when zoomed in.
 */
function addRoads(m: MlMap) {
  try {
    if (m.getLayer("dd-road-fill")) return;
    const beforeLabels = m.getStyle().layers.find((l) => l.type === "symbol")?.id;
    const roads: ExpressionSpecification = ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service", "busway", "raceway"], true, false];
    const paths: ExpressionSpecification = ["match", ["get", "class"], ["track", "path"], true, false];
    const byClass = (major: number, mid: number, small: number): ExpressionSpecification => ["match", ["get", "class"], ["motorway", "trunk", "primary"], major, ["secondary", "tertiary"], mid, small];
    const round = { "line-cap": "round", "line-join": "round" } as const;
    m.addLayer(
      {
        id: "dd-road-casing",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: roads,
        layout: round,
        paint: {
          "line-color": "rgba(90,78,55,0.6)",
          "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 8, byClass(2, 1.4, 0.8), 12, byClass(5, 3.6, 2.4), 15, byClass(12, 9, 6), 18, byClass(30, 22, 14)]
        }
      },
      beforeLabels
    );
    m.addLayer(
      {
        id: "dd-road-fill",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: roads,
        layout: round,
        paint: {
          "line-color": ["match", ["get", "class"], ["motorway", "trunk"], "#f39c4a", "primary", "#f6b955", "secondary", "#f8d77a", "tertiary", "#fff2b3", "#ffffff"],
          "line-width": ["interpolate", ["exponential", 1.4], ["zoom"], 8, byClass(1.2, 0.8, 0.4), 12, byClass(3.6, 2.4, 1.4), 15, byClass(9.5, 7, 4.5), 18, byClass(26, 19, 11)]
        }
      },
      beforeLabels
    );
    m.addLayer(
      {
        id: "dd-road-path",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: paths,
        minzoom: 12,
        layout: { "line-join": "round" },
        paint: {
          "line-color": "rgba(120,95,60,0.85)",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.8, 16, 2.2],
          "line-dasharray": [2, 1.5]
        }
      },
      beforeLabels
    );
  } catch (e) {
    console.warn("roads", e);
  }
}

export interface RealMapProps {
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
  /** A place to open on at street level when there is no customer position (the seller's own shop). */
  focus?: Pt | null;
  /** Moves the map here each time a new point is given. */
  jump?: Pt | null;
  /** Brings this point to the middle without zooming out. */
  look?: Pt | null;
  sky?: "day" | "dusk" | "night";
  /** Called when the map cannot load (no WebGL, tiles blocked): show the drawn map instead. */
  onFail: () => void;
  label: string;
}

/**
 * The real map: dark OpenStreetMap tiles, tilted with 3D buildings, and the
 * demo shops, zones and free circle drawn on top.
 */
export function RealMap(props: RealMapProps) {
  const { shops, zones, home, unlocked, statePass, selectedShop, selectedZone, picking = false, showZones = true, label } = props;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const me = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef(props);
  useEffect(() => {
    cb.current = props;
  });

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let instance: MlMap | null = null;
    const timeout = setTimeout(() => { if (!map.current?.isStyleLoaded()) cb.current.onFail(); }, 12000);
    void (async () => {
      try {
        const ml = await import("maplibre-gl");
        const workerUrl = (await import("maplibre-gl/dist/maplibre-gl-worker.mjs?url")).default;
        ml.setWorkerUrl(new URL(workerUrl, window.location.href).href);
        // Use the bundled district map when the app ships one; otherwise the live tile server.
        const manifest = await loadManifest();
        let style: string | StyleSpecification = STYLE_URL;
        if (manifest) {
          ml.addProtocol("ddpack", packLoader(manifest));
          style = await packStyle();
        }
        if (cancelled || !box.current) return;
        const start = cb.current.home ?? cb.current.focus ?? { x: WORLD_KM * 0.55, y: WORLD_KM * 0.3 };
        instance = new ml.Map({
          container: box.current,
          style,
          center: toLngLat(start),
          zoom: 9.2,
          pitch: 0,
          bearing: 0,
          maxPitch: 70,
          maxZoom: 19,
          minZoom: 7,
          maxBounds: areaBounds(),
          attributionControl: { compact: true },
          cooperativeGestures: false
        });
        map.current = instance;
        instance.on("error", (e) => {
          if (!instance?.isStyleLoaded()) cb.current.onFail();
          console.warn("map", e.error?.message);
        });
        instance.on("load", () => {
          const m = instance;
          if (!m || cancelled) return;
          m.setSky({ "sky-color": "#8ec5ec", "horizon-color": "#dceefb", "fog-color": "#eef3f6", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.35 });
          // 3D buildings from the OpenMapTiles building layer.
          if (!m.getLayer("dd-buildings") && !m.getLayer("building-3d")) {
            m.addLayer({
              id: "dd-buildings",
              source: "openmaptiles",
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 12,
              paint: {
                "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#e6dccb", 30, "#cdbfa8"],
                "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
                "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
                "fill-extrusion-opacity": 0.85
              }
            });
          }
          addRoads(m);
          m.addSource("dd-zones", { type: "geojson", data: fc([]) });
          m.addSource("dd-circle", { type: "geojson", data: fc([]) });
          m.addSource("dd-shops", { type: "geojson", data: fc([]) });
          m.addLayer({ id: "dd-zone-fill", type: "fill", source: "dd-zones", paint: { "fill-color": ["case", ["==", ["get", "open"], 1], "rgba(14,143,166,0.06)", "rgba(40,50,70,0.22)"] } });
          m.addLayer({ id: "dd-zone-line", type: "line", source: "dd-zones", paint: { "line-color": ["case", ["==", ["get", "selected"], 1], "#d6b46c", ["==", ["get", "open"], 1], "rgba(14,143,166,0.75)", "rgba(60,70,90,0.55)"], "line-width": ["case", ["==", ["get", "selected"], 1], 2.5, 1] } });
          m.addLayer({ id: "dd-circle-fill", type: "fill", source: "dd-circle", paint: { "fill-color": "rgba(14,143,166,0.1)" } });
          m.addLayer({ id: "dd-circle-line", type: "line", source: "dd-circle", paint: { "line-color": "#0e8fa6", "line-width": 2, "line-dasharray": [2, 1.5] } });
          m.addLayer({ id: "dd-fog", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 0], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 8, 13, 22], "circle-color": "#d6b46c", "circle-opacity": 0.35, "circle-blur": 1 } });
          m.addLayer({ id: "dd-glow", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 1], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 8, 14, 20], "circle-color": ["case", ["==", ["get", "hit"], 1], "#7cf0a8", "#f2c46d"], "circle-opacity": 0.35, "circle-blur": 1 } });
          m.addLayer({ id: "dd-shop", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 1], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 3.5, 14, 8], "circle-color": ["case", ["==", ["get", "hit"], 1], "#7cf0a8", ["==", ["get", "own"], 1], "#ffffff", "#e8bf6a"], "circle-stroke-color": ["case", ["==", ["get", "selected"], 1], "#ffffff", "#1a1206"], "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 3, 1.5], "circle-pitch-alignment": "map" } });
          m.addLayer({ id: "dd-shop-label", type: "symbol", source: "dd-shops", filter: ["==", ["get", "visible"], 1], minzoom: 13, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-offset": [0, 1.3], "text-anchor": "top" }, paint: { "text-color": "#3b2a0a", "text-halo-color": "#ffffff", "text-halo-width": 1.5 } });

          void addStalls(m).then(() => {
            if (cancelled) return;
            m.addLayer({ id: "dd-stall", type: "symbol", source: "dd-shops", filter: ["==", ["get", "visible"], 1], minzoom: 12.500, layout: { "icon-image": ["get", "stall"], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-size": ["interpolate", ["linear"], ["zoom"], 12.500, 0.75, 16, 1.4] }, paint: { "icon-opacity": ["interpolate", ["linear"], ["zoom"], 12.500, 0, 12.800, 1] } }, m.getLayer("dd-shop-label") ? "dd-shop-label" : undefined);
          }).catch(() => undefined); // the dots stay

          m.on("click", (e) => {
            const p = cb.current;
            if (p.picking) { p.onPick?.(fromLngLat(e.lngLat.lng, e.lngLat.lat)); return; }
            const shop = m.queryRenderedFeatures(e.point, { layers: ["dd-stall", "dd-shop", "dd-glow"].filter((l) => m.getLayer(l)) })[0];
            if (shop) { p.onSelectShop?.(String(shop.properties.id)); return; }
            const zone = m.queryRenderedFeatures(e.point, { layers: ["dd-zone-fill"] })[0];
            if (zone && !zone.properties.open) p.onSelectZone?.(String(zone.properties.id));
          });
          for (const layer of ["dd-shop", "dd-glow"]) {
            m.on("mouseenter", layer, () => { m.getCanvas().style.cursor = "pointer"; });
            m.on("mouseleave", layer, () => { m.getCanvas().style.cursor = ""; });
          }
          setReady(true);
          // Fly in from above, tilting into 3D.
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          const h = cb.current.home ?? cb.current.focus ?? null;
          const narrow = (box.current?.clientWidth ?? 800) < 600;
          m.easeTo({ center: toLngLat(h ?? start), zoom: h ? (narrow ? 13 : 13.4) : narrow ? 8.3 : 9, pitch: h ? 58 : 40, bearing: -20, duration: reduce ? 0 : 2600, easing: (t) => 1 - Math.pow(1 - t, 3) });
        });
      } catch {
        cb.current.onFail();
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      me.current?.remove();
      instance?.remove();
      map.current = null;
    };
  }, []);

  // Keep the overlays in step with the data.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    (m.getSource("dd-shops") as GeoJSONSource | undefined)?.setData(shopsData(shops, selectedShop));
    (m.getSource("dd-zones") as GeoJSONSource | undefined)?.setData(showZones ? zonesData(zones, unlocked, statePass, selectedZone) : fc([]));
    (m.getSource("dd-circle") as GeoJSONSource | undefined)?.setData(circleData(home));
  }, [ready, shops, zones, unlocked, statePass, selectedShop, selectedZone, home, showZones]);

  // The seller's own shop: a pin that is easy to see.
  const ownLoc = shops.find((m) => m.shop.own)?.shop.loc ?? null;
  const ownX = ownLoc?.x;
  const ownY = ownLoc?.y;
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || ownX === undefined || ownY === undefined) return;
    let pin: Marker | null = null;
    let gone = false;
    void import("maplibre-gl").then((ml) => {
      if (gone) return;
      // The pin stands above the shop's dot, so a tap on it opens the shop too.
      const el = document.createElement("div");
      el.className = "real-map__pin";
      if (cb.current.onSelectShop) Object.assign(el.style, { pointerEvents: "auto", cursor: "pointer" });
      el.addEventListener("click", (e) => { if (cb.current.picking) return; e.stopPropagation(); cb.current.onSelectShop?.("own"); });
      pin = new ml.Marker({ element: el, anchor: "bottom" }).setLngLat(toLngLat({ x: ownX, y: ownY })).addTo(m);
    });
    return () => { gone = true; pin?.remove(); };
  }, [ready, ownX, ownY]);

  const jump = props.jump;
  useEffect(() => {
    if (!ready || !jump) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.current?.flyTo({ center: toLngLat(jump), zoom: 14.5, pitch: 30, duration: still ? 0 : 1200 });
  }, [ready, jump]);

  const look = props.look;
  useEffect(() => {
    const m = map.current;
    if (!ready || !look || !m) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    m.easeTo({ center: toLngLat(look), zoom: Math.max(m.getZoom(), 14), duration: still ? 0 : 700 });
  }, [ready, look]);

  // The customer's own position: a pulsing marker.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    void import("maplibre-gl").then((ml) => {
      me.current?.remove();
      me.current = null;
      if (!home) return;
      const el = document.createElement("div");
      el.className = "real-map__me";
      me.current = new ml.Marker({ element: el }).setLngLat(toLngLat(home)).addTo(m);
    });
  }, [ready, home]);

  useEffect(() => {
    const c = map.current?.getCanvas();
    if (c) c.style.cursor = picking ? "crosshair" : "";
  }, [picking, ready]);

  return (
    <div className={`demo-map real-map${picking ? " is-picking" : ""}`}>
      <div ref={box} className="real-map__canvas" role="application" aria-label={label} />
      {!ready ? <div className="real-map__loading">Loading map…</div> : null}
      <div className="demo-map__tools">
        <button type="button" className="demo-map__btn" aria-label="Zoom in" onClick={() => map.current?.zoomIn({ duration: 300 })} data-testid="map-zoom-in">
          <IconPlus />
        </button>
        <button type="button" className="demo-map__btn" aria-label="Zoom out" onClick={() => map.current?.zoomOut({ duration: 300 })}>
          <IconMinus />
        </button>
        {home ?? props.focus ? (
          <button type="button" className="demo-map__btn" aria-label={home ? "Centre on my location" : "Centre on my shop"} onClick={() => { const c = home ?? props.focus; if (c) map.current?.flyTo({ center: toLngLat(c), zoom: 15.5, pitch: 55, bearing: -18, duration: 1400 }); }}>
            <IconCrosshair />
          </button>
        ) : null}
      </div>
    </div>
  );
}
