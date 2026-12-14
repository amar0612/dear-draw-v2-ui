#!/usr/bin/env node
/**
 * Builds the offline Cooch Behar map pack: OpenStreetMap vector tiles for
 * the district (zoom 5 to 14: every road, street and lane), label fonts,
 * map icons and the street style, from the free OpenFreeMap service.
 *
 * Why: the claude.ai preview, and a phone with a weak connection, cannot
 * reach a tile server, so the app ships the district's map itself.
 *
 *   node scripts/build-map-pack.mjs            → public/map/ (not committed)
 *   MAP_CACHE=/some/dir  reuses downloaded tiles between runs.
 *
 * Map data © OpenStreetMap contributors (ODbL), tiles by OpenFreeMap / OpenMapTiles.
 */
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";

const BBOX = { w: 88.66, s: 25.92, e: 89.92, n: 26.62 }; // Cooch Behar district with a margin
const MIN_Z = 5;
const MAX_Z = 14;
const HOST = "https://tiles.openfreemap.org";
const FONTS = ["Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic"];
const RANGES = ["0-255", "256-511", "2304-2559", "8192-8447"]; // Latin, Bengali, punctuation
const OUT = path.resolve("public/map");
const CACHE = path.resolve(process.env.MAP_CACHE ?? "node_modules/.cache/dd-map");
const Z14_PACKS = 4;

const tileXY = (lat, lng, z) => {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n)];
};

async function get(url, file) {
  try {
    if ((await stat(file)).isFile()) return readFile(file);
  } catch {
    // not cached yet
  }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok || res.status === 204 || res.status === 404) {
      const buf = Buffer.from(res.ok ? await res.arrayBuffer() : new ArrayBuffer(0));
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, buf);
      return buf;
    }
    if (attempt >= 4) throw new Error(`${res.status} for ${url}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

async function pool(items, size, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

/** One pack: base64 of gzip(4-byte index length, JSON index {key: [offset, length]}, data). Served as .txt. */
function pack(entries) {
  const index = {};
  let off = 0;
  for (const [k, buf] of entries) {
    index[k] = [off, buf.length];
    off += buf.length;
  }
  const head = Buffer.from(JSON.stringify(index));
  const len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([len, head, ...entries.map(([, b]) => b)]), { level: 9 }).toString("base64");
}

const style = await (await fetch(`${HOST}/styles/liberty`)).json();
const tilejson = await (await fetch(style.sources.openmaptiles.url)).json();
const tileUrl = tilejson.tiles[0];

const tiles = [];
for (let z = MIN_Z; z <= MAX_Z; z++) {
  const [x0, y0] = tileXY(BBOX.n, BBOX.w, z);
  const [x1, y1] = tileXY(BBOX.s, BBOX.e, z);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.push({ z, x, y });
}
console.log(`${tiles.length} tiles`);
const data = new Map();
await pool(tiles, 6, async (t) => {
  const url = tileUrl.replace("{z}", t.z).replace("{x}", t.x).replace("{y}", t.y);
  data.set(`${t.z}/${t.x}/${t.y}`, await get(url, path.join(CACHE, "tiles", `${t.z}`, `${t.x}`, `${t.y}.pbf`)));
});
const glyphs = [];
for (const f of FONTS) for (const r of RANGES) {
  const url = `${HOST}/fonts/${encodeURIComponent(f)}/${r}.pbf`;
  glyphs.push([`glyphs/${f}/${r}`, await get(url, path.join(CACHE, "fonts", f, `${r}.pbf`))]);
}

await mkdir(path.join(OUT, "sprite"), { recursive: true });
for (const suffix of [".json", ".png", "@2x.json", "@2x.png"]) {
  await writeFile(path.join(OUT, "sprite", `ofm${suffix}`), await get(`${style.sprite}${suffix}`, path.join(CACHE, "sprite", `ofm${suffix}`)));
}

// Split into packs so a phone only downloads what it looks at.
const [zx0] = tileXY(BBOX.n, BBOX.w, MAX_Z);
const [zx1] = tileXY(BBOX.s, BBOX.e, MAX_Z);
const step = Math.ceil((zx1 - zx0 + 1) / Z14_PACKS);
const packs = [
  { file: "pack-base.txt", minZ: 0, maxZ: 12, glyphs: true },
  { file: "pack-13.txt", minZ: 13, maxZ: 13 },
  ...Array.from({ length: Z14_PACKS }, (_, i) => ({ file: `pack-14-${i}.txt`, minZ: 14, maxZ: 14, minX: zx0 + i * step, maxX: zx0 + (i + 1) * step - 1 }))
];
for (const p of packs) {
  const entries = [...data.entries()].filter(([k]) => {
    const [z, x] = k.split("/").map(Number);
    return z >= p.minZ && z <= p.maxZ && (p.minX === undefined || (x >= p.minX && x <= p.maxX));
  }).filter(([, b]) => b.length > 0);
  if (p.glyphs) entries.push(...glyphs);
  const text = pack(entries);
  await writeFile(path.join(OUT, p.file), text);
  console.log(`${p.file}: ${entries.length} entries, ${(text.length / 1e6).toFixed(1)} MB`);
  delete p.glyphs;
}

// The street style, pointed at the pack. Shaded relief comes from another server: dropped.
delete style.sources.ne2_shaded;
style.layers = style.layers.filter((l) => l.source !== "ne2_shaded");
style.sources.openmaptiles = {
  type: "vector",
  tiles: ["ddpack://tiles/{z}/{x}/{y}"],
  minzoom: 0,
  maxzoom: MAX_Z,
  bounds: [BBOX.w, BBOX.s, BBOX.e, BBOX.n],
  attribution: tilejson.attribution ?? '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
};
style.glyphs = "ddpack://glyphs/{fontstack}/{range}";
style.sprite = "sprite/ofm"; // made absolute by the app
await writeFile(path.join(OUT, "style.json"), JSON.stringify(style));
await writeFile(path.join(OUT, "manifest.json"), JSON.stringify({ version: 1, area: "cooch-behar-district", bbox: BBOX, minZoom: MIN_Z, maxZoom: MAX_Z, ranges: RANGES, packs }));
console.log(`written to ${OUT}`);
