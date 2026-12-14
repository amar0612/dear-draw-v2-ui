import type { StyleSpecification } from "maplibre-gl";

/**
 * Reads the offline Cooch Behar map pack (built by scripts/build-map-pack.mjs
 * into public/map/). With it the street map works without any tile server:
 * inside the claude.ai preview, which blocks other sites, and on weak connections.
 */

interface PackInfo {
  file: string;
  minZ: number;
  maxZ: number;
  minX?: number;
  maxX?: number;
}
interface Manifest {
  version: 1;
  packs: PackInfo[];
}
interface Pack {
  index: Record<string, [number, number]>;
  data: Uint8Array;
}

const at = (p: string) => new URL(p, document.baseURI).href;
const packs = new Map<string, Promise<Pack>>();
let manifest: Promise<Manifest | null> | null = null;

export function loadManifest(): Promise<Manifest | null> {
  manifest ??= fetch(at("map/manifest.json"))
    .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : null))
    .catch(() => null);
  return manifest;
}

async function readPack(file: string): Promise<Pack> {
  const text = await (await fetch(at(`map/${file}`))).text();
  const bin = atob(text.trim());
  const gz = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) gz[i] = bin.charCodeAt(i);
  const raw = new Uint8Array(await new Response(new Response(gz).body?.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const headLen = new DataView(raw.buffer).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + headLen))) as Pack["index"];
  return { index, data: raw.subarray(4 + headLen) };
}

function pack(file: string): Promise<Pack> {
  let p = packs.get(file);
  if (!p) {
    p = readPack(file);
    p.catch(() => packs.delete(file));
    packs.set(file, p);
  }
  return p;
}

/** Which pack holds a key such as "tiles/14/12227/6934" or "glyphs/Noto Sans Regular/0-255". */
export function packFor(m: Manifest, key: string): PackInfo | undefined {
  if (key.startsWith("glyphs/")) return m.packs[0];
  const [, z = 0, x = 0] = key.split("/").map(Number);
  return m.packs.find((p) => z >= p.minZ && z <= p.maxZ && (p.minX === undefined || (x >= p.minX && x <= (p.maxX ?? x))));
}

/** Answers the map's "ddpack://" requests from the pack. Missing tiles are empty (no roads there). */
export function packLoader(m: Manifest) {
  return async (params: { url: string }): Promise<{ data: ArrayBuffer }> => {
    let key = decodeURIComponent(params.url.replace(/^ddpack:\/\//, "")).replace(/\.pbf$/, "");
    // A label may ask for several fonts at once: the first is the one packed.
    if (key.startsWith("glyphs/")) {
      const [, stack = "", range = ""] = key.split("/");
      key = `glyphs/${stack.split(",")[0]?.trim()}/${range}`;
    }
    const info = packFor(m, key);
    if (!info) return { data: new ArrayBuffer(0) };
    const p = await pack(info.file);
    // Tiles are stored as "z/x/y", fonts as "glyphs/<font>/<range>".
    const hit = p.index[key.startsWith("tiles/") ? key.slice(6) : key];
    if (!hit) return { data: new ArrayBuffer(0) };
    return { data: p.data.slice(hit[0], hit[0] + hit[1]).buffer };
  };
}

export async function packStyle(): Promise<StyleSpecification> {
  const style = (await (await fetch(at("map/style.json"))).json()) as StyleSpecification;
  return { ...style, sprite: at("map/sprite/ofm") };
}
