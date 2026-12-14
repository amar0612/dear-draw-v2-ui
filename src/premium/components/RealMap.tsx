import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import type { Feature, FeatureCollection } from "geojson";
import { IconCrosshair } from "../../components/icons";
import { areaBounds, circleRing, fromLngLat, FREE_RADIUS_KM, toLngLat, WORLD_KM, type Pt } from "../geo";
import type { Zone } from "../zones";
import type { MapShop } from "./DemoMap";

/** Free vector map tiles from OpenFreeMap (OpenStreetMap data): no key, no account. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";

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
        properties: { id: shop.id, visible: visible ? 1 : 0, hit: hit ? 1 : 0, own: shop.own ? 1 : 0, selected: shop.id === selected ? 1 : 0, name: visible ? shop.name : "" },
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

/** Recolour the free dark base map to the Dear Draw navy and cyan palette. */
function tint(m: MlMap) {
  for (const layer of m.getStyle().layers) {
    const id = layer.id;
    try {
      if (layer.type === "background") m.setPaintProperty(id, "background-color", "#060b16");
      else if (layer.type === "fill" && /water/.test(id)) m.setPaintProperty(id, "fill-color", "#0a1a31");
      else if (layer.type === "fill" && /landcover|landuse|park|wood/.test(id)) m.setPaintProperty(id, "fill-color", "#0a1220");
      else if (layer.type === "line" && /water|river/.test(id)) m.setPaintProperty(id, "line-color", "#123058");
      else if (layer.type === "line" && /highway|road|transportation|bridge|tunnel/.test(id)) {
        m.setPaintProperty(id, "line-color", /major|trunk|primary|motorway/.test(id) ? "rgba(98,211,230,0.34)" : "rgba(120,150,200,0.16)");
      } else if (layer.type === "symbol") {
        m.setPaintProperty(id, "text-color", /place|city|town|village/.test(id) ? "#c9d4ec" : "#7d8aa8");
        m.setPaintProperty(id, "text-halo-color", "#050913");
      }
    } catch {
      // a layer without that property: leave it as it is
    }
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
        if (cancelled || !box.current) return;
        const start = cb.current.home ?? { x: WORLD_KM * 0.55, y: WORLD_KM * 0.3 };
        instance = new ml.Map({
          container: box.current,
          style: STYLE_URL,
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
          tint(m);
          m.setSky({ "sky-color": "#0a1328", "horizon-color": "#1b2c55", "fog-color": "#070c18", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.35 });
          // 3D buildings from the OpenMapTiles building layer.
          if (!m.getLayer("dd-buildings")) {
            m.addLayer({
              id: "dd-buildings",
              source: "openmaptiles",
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 12,
              paint: {
                "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#1b2740", 30, "#2b3d63"],
                "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6],
                "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
                "fill-extrusion-opacity": 0.85
              }
            });
          }
          m.addSource("dd-zones", { type: "geojson", data: fc([]) });
          m.addSource("dd-circle", { type: "geojson", data: fc([]) });
          m.addSource("dd-shops", { type: "geojson", data: fc([]) });
          m.addLayer({ id: "dd-zone-fill", type: "fill", source: "dd-zones", paint: { "fill-color": ["case", ["==", ["get", "open"], 1], "rgba(98,211,230,0.06)", "rgba(6,10,20,0.42)"] } });
          m.addLayer({ id: "dd-zone-line", type: "line", source: "dd-zones", paint: { "line-color": ["case", ["==", ["get", "selected"], 1], "#d6b46c", ["==", ["get", "open"], 1], "rgba(98,211,230,0.55)", "rgba(150,160,190,0.45)"], "line-width": ["case", ["==", ["get", "selected"], 1], 2.5, 1] } });
          m.addLayer({ id: "dd-circle-fill", type: "fill", source: "dd-circle", paint: { "fill-color": "rgba(98,211,230,0.08)" } });
          m.addLayer({ id: "dd-circle-line", type: "line", source: "dd-circle", paint: { "line-color": "#62d3e6", "line-width": 2, "line-dasharray": [2, 1.5] } });
          m.addLayer({ id: "dd-fog", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 0], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 8, 13, 22], "circle-color": "#d6b46c", "circle-opacity": 0.35, "circle-blur": 1 } });
          m.addLayer({ id: "dd-glow", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 1], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 8, 14, 20], "circle-color": ["case", ["==", ["get", "hit"], 1], "#7cf0a8", "#f2c46d"], "circle-opacity": 0.35, "circle-blur": 1 } });
          m.addLayer({ id: "dd-shop", type: "circle", source: "dd-shops", filter: ["==", ["get", "visible"], 1], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 3.5, 14, 8], "circle-color": ["case", ["==", ["get", "hit"], 1], "#7cf0a8", ["==", ["get", "own"], 1], "#ffffff", "#e8bf6a"], "circle-stroke-color": ["case", ["==", ["get", "selected"], 1], "#ffffff", "#1a1206"], "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 3, 1.5], "circle-pitch-alignment": "map" } });
          m.addLayer({ id: "dd-shop-label", type: "symbol", source: "dd-shops", filter: ["==", ["get", "visible"], 1], minzoom: 13, layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-offset": [0, 1.3], "text-anchor": "top" }, paint: { "text-color": "#f1dcaa", "text-halo-color": "#070b14", "text-halo-width": 1.5 } });

          m.on("click", (e) => {
            const p = cb.current;
            if (p.picking) { p.onPick?.(fromLngLat(e.lngLat.lng, e.lngLat.lat)); return; }
            const shop = m.queryRenderedFeatures(e.point, { layers: ["dd-shop", "dd-glow"] })[0];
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
          const h = cb.current.home;
          const narrow = (box.current?.clientWidth ?? 800) < 600;
          m.easeTo({ center: toLngLat(h ?? start), zoom: h ? (narrow ? 11.3 : 12.2) : narrow ? 8.3 : 9, pitch: h ? 58 : 40, bearing: -20, duration: reduce ? 0 : 2600, easing: (t) => 1 - Math.pow(1 - t, 3) });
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
      {home ? (
        <div className="demo-map__tools">
          <button type="button" className="demo-map__btn" aria-label="Centre on my location" onClick={() => map.current?.flyTo({ center: toLngLat(home), zoom: (box.current?.clientWidth ?? 800) < 600 ? 11.5 : 12.5, pitch: 55, bearing: -18, duration: 1600 })}>
            <IconCrosshair />
          </button>
        </div>
      ) : null}
    </div>
  );
}
