import { memo, type CSSProperties } from "react";

/* The three places the draws belong to. All decorative and drawn here, so nothing is downloaded. */

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** A great hornbill, the bird of Nagaland, facing right. */
function Hornbill() {
  return (
    <svg viewBox="0 0 150 90" className="hornbill" aria-hidden="true">
      <path d="M8 50 L50 44 L50 54 L10 62Z" fill="#fdf6e3" />
      <path d="M20 48.4 L30 47 L31 57.6 L21 59.8Z" fill="#17130f" />
      <g className="hornbill__wing hornbill__wing--far"><path d="M60 46 C50 30 44 14 48 2 C64 8 80 26 84 46Z" fill="#2c2620" /></g>
      <path d="M44 48 C58 36 86 38 98 42 C106 36 116 34 121 40 C124 46 116 51 106 52 C92 62 60 62 44 54Z" fill="#17130f" />
      <path d="M96 42 C104 37 111 36 116 38 L112 51 L98 52Z" fill="#fff1c4" />
      <path d="M115 37 C130 36 141 43 146 56 C136 49 126 48 114 49Z" fill="#f6a821" />
      <path d="M108 35 C114 26 128 27 133 35 C126 37 118 37 112 39Z" fill="#ffcf4a" />
      <circle cx="113.5" cy="42" r="2.2" fill="#c3291d" />
      <g className="hornbill__wing"><path d="M56 48 C40 34 26 18 24 4 C48 6 80 26 90 48Z" fill="#221d18" /><path d="M36 21 C48 24 64 33 74 44 L66 45 C56 36 44 28 38 26Z" fill="#fdf6e3" /></g>
    </svg>
  );
}

/** A Naga morung: a steep thatched house with crossed horns on the gable. */
function Morung({ x, y, s = 1, lit = false }: { x: number; y: number; s?: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-34 0 V-34 H34 V0Z" fill={lit ? "#4a2413" : "#7a4522"} />
      {[-26, -17, 17, 26].map((v) => <path key={v} d={`M${v} 0 V-34`} stroke="#000" strokeOpacity="0.25" strokeWidth="1.5" />)}
      <path d="M-9 0 V-24 Q0 -32 9 -24 V0Z" fill={lit ? "#ffc35a" : "#2a150a"} />
      <path d="M0 -104 C-8 -70 -32 -40 -58 -24 L-34 -22 L0 -58 L34 -22 L58 -24 C32 -40 8 -70 0 -104Z" fill={lit ? "#6b4322" : "#c08a45"} />
      <path d="M0 -58 L-32 -24 H32Z" fill={lit ? "#33180d" : "#8d3b1f"} />
      <path d="M0 -50 L-8 -40 L0 -30 L8 -40Z M-17 -34 L-22 -28 L-17 -25 L-12 -28Z M17 -34 L22 -28 L17 -25 L12 -28Z" fill={lit ? "#ffb35a" : "#fdf0d2"} />
      <path d="M-13 -122 C-14 -110 -6 -102 5 -92 M13 -122 C14 -110 6 -102 -5 -92" fill="none" stroke={lit ? "#a87843" : "#fdf0d2"} strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function Sun() {
  return (
    <>
      <div className="stage__sun"><i /><b /></div>
      <svg className="stage__land" viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice">
        <path d="M0 128 C90 92 170 84 260 112 S420 62 520 92 S700 70 800 104 V240 H0Z" fill="#7fc0b4" />
        <path d="M0 152 C120 118 210 126 300 146 S470 112 570 134 S720 118 800 136 V240 H0Z" fill="#3f9270" />
        <g fill="none" stroke="#c9e58a" strokeOpacity="0.55" strokeWidth="2.5">
          {[0, 9, 19, 30].map((d) => <path key={d} d={`M${430 + d} ${152 + d} C480 ${132 + d} 560 ${138 + d} ${640 - d} ${150 + d}`} />)}
        </g>
        <path d="M0 184 C130 158 240 176 340 188 S560 170 660 180 S760 176 800 172 V240 H0Z" fill="#1f6a4d" />
        <Morung x={278} y={194} s={0.86} /><Morung x={356} y={200} s={0.58} />
        <g fill="#12492f">{[[232, 200], [404, 200], [540, 192], [566, 194], [120, 186], [690, 188]].map(([x = 0, y = 0]) => <path key={x} d={`M${x} ${y} q-3 -22 -2 -34 q-14 -6 -20 4 q6 -14 20 -11 q-6 -12 -16 -10 q14 -8 19 6 q4 -14 17 -8 q-11 0 -14 11 q14 -4 19 9 q-9 -8 -19 -1 q-1 16 1 34Z`} />)}</g>
        <path d="M0 212 C160 194 300 206 420 212 S680 200 800 208 V240 H0Z" fill="#0c3b2b" />
      </svg>
      <div className="stage__fly"><Hornbill /></div>
      <div className="stage__fly stage__fly--2"><Hornbill /></div>
    </>
  );
}

const FLAGS = ["#2f7fe0", "#fdfdfd", "#e2483d", "#2fa866", "#f5c33b"];
/** Prayer flags along a hanging rope from (x1,y1) to (x2,y2). */
function FlagLine({ x1, y1, x2, y2, sag, n }: { x1: number; y1: number; x2: number; y2: number; sag: number; n: number }) {
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2 + sag;
  const at = (t: number) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * cy + t * t * y2] as const;
  return (
    <g>
      <path d={`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = at((i + 0.5) / n);
        return (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <g className="flag" style={vars({ "--d": `${-(i % 7) * 0.31}s` })}>
              <path d="M-6.5 0 H6.5 V16 H-6.500Z" fill={FLAGS[i % 5]} />
              <path d="M-3.5 5 H3.5 M-3.5 8 H3.5 M-3.5 11 H2" stroke="#000" strokeOpacity="0.3" strokeWidth="1" />
            </g>
          </g>
        );
      })}
    </g>
  );
}

function Dusk() {
  return (
    <svg className="stage__land" viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="st-glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff0c9" /><stop offset="0.35" stopColor="#ffab6b" /><stop offset="1" stopColor="#8d3f78" /></linearGradient>
        <linearGradient id="st-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9647a" /><stop offset="1" stopColor="#5f2c69" /></linearGradient>
      </defs>
      <path d="M0 150 L70 108 L120 126 L196 74 L236 96 L290 52 L322 70 L372 14 L398 40 L424 28 L476 84 L520 58 L574 104 L640 72 L700 116 L752 92 L800 122 V240 H0Z" fill="url(#st-glow)" />
      <path d="M372 14 L384 62 L366 92 L392 128 L430 150 L520 150 L476 84 L424 28 L398 40Z M290 52 L300 92 L286 122 L330 150 L352 110 L322 70Z M520 58 L530 100 L518 130 L610 150 L574 104Z M196 74 L204 108 L192 136 L262 150 L236 96Z M640 72 L650 112 L700 140 L740 140 L700 116Z" fill="url(#st-shade)" fillOpacity="0.75" />
      <g className="stage__mist"><ellipse cx="250" cy="150" rx="190" ry="11" /><ellipse cx="560" cy="158" rx="220" ry="12" /></g>
      <path d="M0 176 C110 146 230 158 330 172 S540 150 640 164 S760 158 800 166 V240 H0Z" fill="#4b2358" />
      <path d="M0 200 C140 182 280 192 400 194 S660 184 800 196 V240 H0Z" fill="#2a1440" />
      {/* A white chorten with its gold spire. */}
      <g transform="translate(494 198)">
        <path d="M-34 0 H34 V-9 H27 V-17 H-27 V-9 H-34Z" fill="#f7e9ea" />
        <path d="M-21 -17 C-30 -40 -20 -56 0 -56 S30 -40 21 -17Z" fill="#fff" />
        <path d="M0 -56 C20 -56 30 -40 21 -17 H6 C14 -34 12 -48 0 -56Z" fill="#e3b3c4" />
        <path d="M-7 -18 V-32 Q0 -39 7 -32 V-18Z" fill="#7a2338" />
        <path d="M-10 -56 H10 V-65 H-10Z" fill="#f2c14e" />
        <path d="M-8 -65 L-2.5 -99 H2.5 L8 -65Z" fill="#ffd873" />
        <path d="M-6 -101 A6.5 6.5 0 0 0 6 -101Z" fill="#ffe9a8" /><circle cx="0" cy="-106" r="3.2" fill="#ffe9a8" />
      </g>
      <FlagLine x1={494} y1={100} x2={214} y2={62} sag={52} n={19} />
      <FlagLine x1={494} y1={100} x2={800} y2={40} sag={56} n={19} />
      <FlagLine x1={494} y1={122} x2={180} y2={178} sag={30} n={17} />
    </svg>
  );
}

const TOWN = Array.from({ length: 46 }, (_, i) => ({ x: 20 + ((i * 97) % 770), y: 132 + ((i * 29) % 34), d: (i % 9) * 0.7 }));
const LANTERNS = [{ x: 14, s: 0.8, d: 0 }, { x: 33, s: 0.5, d: 5 }, { x: 52, s: 0.65, d: 9 }, { x: 70, s: 1, d: 3 }, { x: 87, s: 0.55, d: 12 }, { x: 24, s: 0.45, d: 14 }];

function Night() {
  return (
    <>
      <div className="stage__moon" />
      {LANTERNS.map((l) => <span key={l.x} className="lantern lantern--drift" style={vars({ left: `${l.x}%`, "--s": l.s, "--d": `${-l.d}s` })} />)}
      <svg className="stage__land" viewBox="0 0 800 240" preserveAspectRatio="xMidYMax slice">
        <path d="M0 120 C110 78 210 96 300 116 S480 74 590 104 S730 90 800 112 V240 H0Z" fill="#232a63" />
        <path d="M0 150 C140 118 250 132 350 146 S560 120 660 138 S760 132 800 140 V240 H0Z" fill="#171d49" />
        <g className="stage__town">{TOWN.map((t) => <rect key={`${t.x}-${t.y}`} x={t.x} y={t.y} width="3" height="3.6" rx="0.5" style={vars({ "--d": `${t.d}s` })} />)}</g>
        <path d="M0 184 C130 166 260 178 380 186 S640 172 800 180 V240 H0Z" fill="#0e1230" />
        <ellipse className="stage__firelight" cx="412" cy="200" rx="120" ry="30" />
        <Morung x={300} y={200} s={0.8} lit /><Morung x={520} y={198} s={0.6} lit />
        <g transform="translate(412 204)">
          <path d="M-18 0 L16 -8 M18 0 L-16 -8" stroke="#5b3318" strokeWidth="6" strokeLinecap="round" />
          <path className="flame" d="M0 -58 C16 -38 20 -20 12 -6 C6 2 -8 2 -13 -6 C-20 -20 -6 -34 0 -58Z" fill="#ff7a2b" />
          <path className="flame flame--in" d="M0 -38 C9 -26 11 -14 6 -5 C3 0 -5 0 -7 -5 C-11 -14 -4 -22 0 -38Z" fill="#ffe08a" />
          {[-14, -4, 5, 15, -9, 10].map((x, i) => <circle key={x} className="ember" cx={x} cy="-34" r="1.8" style={vars({ "--d": `${i * 0.42}s`, "--x": `${x}px` })} />)}
        </g>
        {/* People round the fire. */}
        <g fill="#060818">{[[352, 1], [372, 0.86], [454, 0.94], [476, 1.04]].map(([x = 0, s = 1]) => <g key={x} transform={`translate(${x} 212) scale(${s})`}><circle cx="0" cy="-27" r="5.5" /><path d="M-9 0 C-9 -16 -7 -21 0 -21 S9 -16 9 0Z" /></g>)}</g>
      </svg>
    </>
  );
}

export type StageTone = "sun" | "dusk" | "night";
const STARS = Array.from({ length: 40 }, (_, i) => ({ x: (i * 61.8) % 100, y: (i * 37.3) % 100, d: (i % 7) * 0.6 }));

export const StageArt = memo(function StageArt({ tone }: { tone: StageTone }) {
  return (
    <div className="stage__art" aria-hidden="true">
      {tone === "sun" ? null : <div className="stage__stars">{STARS.map((s) => <i key={s.x} style={vars({ left: `${s.x}%`, top: `${s.y}%`, "--d": `${s.d}s` })} />)}</div>}
      {tone === "sun" ? <Sun /> : tone === "dusk" ? <Dusk /> : <Night />}
    </div>
  );
});
