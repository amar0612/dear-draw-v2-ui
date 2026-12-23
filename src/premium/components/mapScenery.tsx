import { memo } from "react";
import { WORLD_KM, rng, type Pt } from "../geo";
import { TOWNS } from "../world";
import type { Zone } from "../zones";

/*
 * The drawn district: fields, tea gardens, trees, streets and houses. It is a
 * picture, the same on every visit, and never changes while the map moves.
 * Everything is in kilometres; line widths are in screen pixels.
 */
const n = (x: number) => Number(x.toFixed(3));
const townAt = (i: number): Pt => TOWNS[i]?.loc ?? { x: 0, y: 0 };
const LINKS: [number, number][] = [[0, 1], [0, 2], [0, 7], [7, 3], [3, 4], [4, 5], [1, 6]];
const inTown = (p: Pt, pad = 0) => TOWNS.some((t) => Math.hypot(p.x - t.loc.x, p.y - t.loc.y) < t.radius + pad);

/** A road with a gentle bend, so the district does not look ruled. */
const bend = (a: Pt, b: Pt, i: number) => {
  const k = (i % 2 ? 1 : -1) * 0.07;
  return `M${n(a.x)} ${n(a.y)}Q${n((a.x + b.x) / 2 + (b.y - a.y) * k)} ${n((a.y + b.y) / 2 - (b.x - a.x) * k)} ${n(b.x)} ${n(b.y)}`;
};
const ROADS = LINKS.map(([a, b], i) => bend(townAt(a), townAt(b), i)).join("");
const RIVER = "M68 -2C72 12 73 22 73.5 30S77 46 74 62 80 92 78 122";

function draw() {
  const r = rng(71);
  const streets: string[] = [];
  const roofs = ["", "", ""];
  const walls: string[] = [];
  for (const { loc, radius } of TOWNS) {
    const gap = 0.36;
    for (let k = -radius + gap / 2; k < radius; k += gap) {
      const h = Math.sqrt(radius * radius - k * k) * 0.96;
      const w = (r() - 0.5) * 0.12;
      streets.push(`M${n(loc.x + k)} ${n(loc.y - h)}Q${n(loc.x + k + w)} ${n(loc.y)} ${n(loc.x + k)} ${n(loc.y + h)}`, `M${n(loc.x - h)} ${n(loc.y + k)}Q${n(loc.x)} ${n(loc.y + k + w)} ${n(loc.x + h)} ${n(loc.y + k)}`);
      for (let j = -h + gap / 2; j < h; j += gap) {
        if (r() < 0.3) continue;
        const x = loc.x + k + gap / 2 + (r() - 0.5) * 0.08;
        const y = loc.y + j + (r() - 0.5) * 0.08;
        const s = 0.07 + r() * 0.05;
        const c = Math.floor(r() * 3);
        walls.push(`M${n(x - s)} ${n(y)}h${n(s * 2)}v${n(s)}h${n(-s * 2)}z`);
        roofs[c] += `M${n(x - s * 1.25)} ${n(y)}L${n(x)} ${n(y - s)} ${n(x + s * 1.25)} ${n(y)}z`;
      }
    }
  }
  const fields = ["", "", ""];
  const rows: string[] = [];
  for (let i = 0; i < 260; i++) {
    const p = { x: r() * WORLD_KM, y: r() * WORLD_KM };
    const w = 1.6 + r() * 3.4;
    const h = 1.2 + r() * 2.4;
    const k = (r() - 0.5) * 0.8;
    if (inTown(p, 1.5)) continue;
    const c = i % 3;
    fields[c] += `M${n(p.x)} ${n(p.y)}l${n(w)} ${n(k)}l${n(-k)} ${n(h)}l${n(-w)} ${n(-k)}z`;
    if (c === 0) for (let q = 1; q < 6; q++) rows.push(`M${n(p.x - (k * q) / 6)} ${n(p.y + (h * q) / 6)}l${n(w)} ${n(k)}`);
  }
  const trees: string[] = [];
  const shade: string[] = [];
  const blob = (x: number, y: number, s: number) => {
    trees.push(`M${n(x - s)} ${n(y)}a${n(s)} ${n(s)} 0 1 0 ${n(s * 2)} 0a${n(s)} ${n(s)} 0 1 0 ${n(-s * 2)} 0`);
    shade.push(`M${n(x - s * 0.8)} ${n(y + s * 0.75)}a${n(s)} ${n(s * 0.45)} 0 1 0 ${n(s * 2)} 0a${n(s)} ${n(s * 0.45)} 0 1 0 ${n(-s * 2)} 0`);
  };
  for (let i = 0; i < 420; i++) {
    const p = { x: r() * WORLD_KM, y: r() * WORLD_KM };
    if (!inTown(p, 0.6)) blob(p.x, p.y, 0.14 + r() * 0.22);
  }
  // Greener near the towns, where people look closest.
  for (const t of TOWNS) for (let i = 0; i < 46; i++) { const a = r() * 6.28; const d = t.radius * (1.02 + r() * 0.8); blob(t.loc.x + Math.cos(a) * d, t.loc.y + Math.sin(a) * d, 0.05 + r() * 0.09); }
  return { streets: streets.join(""), roofs, walls: walls.join(""), fields, rows: rows.join(""), trees: trees.join(""), shade: shade.join("") };
}
const ART = draw();

/** Ground, water, roads and towns. */
export const Scenery = memo(function Scenery() {
  const pond = townAt(0);
  return (
    <g className="dm-land" aria-hidden="true">
      <rect x={-WORLD_KM} y={-WORLD_KM} width={WORLD_KM * 3} height={WORLD_KM * 3} className="dm-ground" />
      {ART.fields.map((d, i) => <path key={i} d={d} className={`dm-field dm-field--${i}`} />)}
      <path d={ART.rows} className="dm-rows" />
      <path d={RIVER} className="dm-bank" />
      <path d={RIVER} className="dm-river" />
      <path d={RIVER} className="dm-shine" />
      <path d={ROADS} className="dm-road dm-road--edge" />
      <path d={ROADS} className="dm-road" />
      <path d={ART.shade} className="dm-shade" />
      <path d={ART.trees} className="dm-trees" />
      {TOWNS.map((t) => <circle key={t.name} cx={t.loc.x} cy={t.loc.y} r={t.radius} className="dm-town" />)}
      <path d={ART.streets} className="dm-street" />
      <path d={ART.walls} className="dm-wall" />
      {ART.roofs.map((d, i) => <path key={i} d={d} className={`dm-roof dm-roof--${i}`} />)}
      {/* Cooch Behar's palace and its tank. */}
      <g transform={`translate(${pond.x - 1.55} ${pond.y - 0.5}) scale(0.02)`}>
        <rect x="-30" y="-24" width="60" height="50" rx="6" className="dm-park" />
        <path d="M-24 8h48v9h-48z" fill="#f7ead2" /><path d="M-24 8v-7h12v7M12 8v-7h12v7M-7 8v-10h14v10" fill="#e0714f" /><path d="M-7-2a7 8 0 0 1 14 0z" fill="#f2c14e" /><path d="M0-15v6" stroke="#f2c14e" strokeWidth="1.500" />
        <path d="M-20 17v-5M-14 17v-5M-3 17v-7h6v7M14 17v-5M20 17v-5" stroke="#8c4a36" strokeWidth="2" fill="none" />
      </g>
      <ellipse cx={pond.x + 0.55} cy={pond.y + 0.62} rx="0.3" ry="0.19" className="dm-pond" />
    </g>
  );
});

/** Named underneath, so neighbours along the highway do not run into each other. */
const BELOW = new Set(["Mathabhanga", "Haldibari", "Tufanganj"]);

/** Names of the towns, at one size however far the map is zoomed. */
export const TownNames = memo(function TownNames() {
  return (
    <g className="dm-names" aria-hidden="true">
      {TOWNS.map((t) => <g key={t.name} style={{ transform: `translate(${t.loc.x}px, ${t.loc.y + (BELOW.has(t.name) ? t.radius : -t.radius)}px) scale(var(--px))` }}><text y={BELOW.has(t.name) ? 18 : -8} textAnchor="middle" fontSize="13">{t.name}</text></g>)}
    </g>
  );
});

/** Everything a customer has not opened lies under a mist, with the free circle cut out of it. */
export const Mist = memo(function Mist({ id, zones, unlocked, statePass, selected, home, radius }: { id: string; zones: Zone[]; unlocked: ReadonlySet<string>; statePass: boolean; selected: string | null; home: Pt | null; radius: number }) {
  return (
    <>
      <defs>
        <mask id={`${id}-lit`} maskUnits="userSpaceOnUse" x="0" y="0" width={WORLD_KM} height={WORLD_KM}>
          <rect width={WORLD_KM} height={WORLD_KM} fill="#fff" />
          {home ? <circle cx={home.x} cy={home.y} r={radius} fill="#000" /> : null}
        </mask>
      </defs>
      <g mask={`url(#${id}-lit)`} className={home ? undefined : "dm-seek"}>
        {zones.map((z) => <rect key={z.id} data-zone={z.id} x={z.x} y={z.y} width={z.size} height={z.size} className="dm-zone" data-open={statePass || unlocked.has(z.id) || undefined} data-picked={selected === z.id || undefined} />)}
      </g>
      {home ? <circle cx={home.x} cy={home.y} r={radius} className="dm-free" /> : null}
    </>
  );
});
