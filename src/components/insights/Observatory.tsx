import { useMemo, type CSSProperties, type ReactNode } from "react";
import type { EntryStat } from "../../domain/insights";
import "./insights.css";

const W = 360;
const H = 330;
/** Ten places in the sky, winding from the 1st to the 10th so the joining line never crosses itself. */
const PLACES: Array<[number, number]> = [[66, 40], [180, 28], [294, 44], [318, 122], [226, 112], [134, 116], [42, 124], [62, 202], [180, 188], [298, 204]];
const EYE = { x: 180, y: 284 };
const DUST = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 71.3) % 250, r: i % 7 === 0 ? 1.3 : 0.7, d: (i % 9) * -0.6 }));

/** The hills and night behind both Insights pages. Decorative. */
export function NightSky({ children }: { children?: ReactNode }) {
  return (
    <svg className="obs__art" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {DUST.map((s, i) => <circle key={i} className="obs__dust" cx={s.x} cy={s.y} r={s.r} style={{ animationDelay: `${s.d}s` }} />)}
      <path className="obs__comet" d="M300 20 l46 -18" />
      <path d="M-200 330 V262 Q-90 214 0 262 Q70 226 140 268 Q230 240 290 258 Q360 226 440 262 Q500 230 560 256 V330Z" fill="#1a2152" />
      <path d="M-200 330 V296 Q-60 262 60 300 Q180 278 300 300 Q430 262 560 292 V330Z" fill="#0b0f2b" />
      {children}
    </svg>
  );
}

/** The observatory, its telescope turned by `turn` degrees with a beam of length `reach`. */
export function Telescope({ turn = 0, reach }: { turn?: number; reach: number }) {
  return (
    <>
      <defs>
        <linearGradient id="obs-beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ffe2a0" stopOpacity="0.55" /><stop offset="1" stopColor="#ffe2a0" stopOpacity="0.06" /></linearGradient>
        <linearGradient id="obs-dome" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#dfe6ff" /><stop offset="1" stopColor="#6673b0" /></linearGradient>
      </defs>
      <g className="obs__scope" style={{ transform: `rotate(${turn.toFixed(1)}deg)`, transformOrigin: `${EYE.x}px ${EYE.y}px` }}>
        {reach ? <path d={`M${EYE.x - 5} ${EYE.y - 34} L${EYE.x - 17} ${EYE.y - reach} H${EYE.x + 17} L${EYE.x + 5} ${EYE.y - 34}Z`} fill="url(#obs-beam)" /> : null}
        <rect x={EYE.x - 7} y={EYE.y - 42} width="14" height="44" rx="3" fill="#ffd98f" />
        <rect x={EYE.x - 9} y={EYE.y - 46} width="18" height="7" rx="2" fill="#b98132" />
      </g>
      <path d="M146 300 a34 34 0 0 1 68 0Z" fill="url(#obs-dome)" />
      <rect x="142" y="299" width="76" height="32" fill="#39437e" />
      <rect x="142" y="299" width="76" height="4" fill="#aab6ec" />
      <path d="M172 331 v-14 a8 8 0 0 1 16 0 v14Z" fill="#ffc766" />
    </>
  );
}

function starPath(r: number): string {
  const q = r * 0.2;
  return `M0 ${-r} Q${q} ${-q} ${r} 0 Q${q} ${q} 0 ${r} Q${-q} ${q} ${-r} 0 Q${-q} ${-q} 0 ${-r}Z`;
}

/** The most frequent entries as stars. A star's area follows its count; the telescope turns to the chosen one. */
export function Observatory({ stars, selected, onSelect, busy }: { stars: EntryStat[]; selected: string | null; onSelect: (entry: string) => void; busy: boolean }) {
  const max = stars[0]?.count ?? 1;
  const placed = useMemo(() => stars.slice(0, PLACES.length).map((s, i) => ({ s, at: PLACES[i] ?? [0, 0] })), [stars]);
  const target = placed.find((p) => p.s.entry === selected);
  const dx = target ? target.at[0] - EYE.x : 0;
  const dy = target ? target.at[1] - EYE.y : -1;
  const turn = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const reach = target ? Math.hypot(dx, dy) : 0;
  return (
    <div className="obs__sky" aria-busy={busy}>
      <NightSky>
        {placed.length > 1 ? <polyline key={placed.map((p) => p.s.entry).join()} className="obs__line" pathLength={1} points={placed.map((p) => p.at.join(",")).join(" ")} /> : null}
        <Telescope turn={turn} reach={reach} />
      </NightSky>
      {placed.map(({ s, at }, i) => (
        <button key={s.entry} type="button" className="star" aria-pressed={s.entry === selected} aria-label={`${s.entry}, appeared ${s.count} times`} onClick={() => onSelect(s.entry)}
          style={{ left: `${(at[0] / W) * 100}%`, top: `${(at[1] / H) * 100}%`, "--i": i } as CSSProperties}>
          <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d={starPath(19 * Math.sqrt(s.count / max))} /></svg>
          <b>{s.entry}</b>
        </button>
      ))}
    </div>
  );
}
