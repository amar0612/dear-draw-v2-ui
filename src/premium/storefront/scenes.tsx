import type { ReactNode } from "react";

/*
 * The drawings behind each store front theme. A scene is the inside of the shop
 * (360 x 190), a crown sits on top of the sign (360 x 64). All decorative.
 */

/** The shopkeeper, greeting with folded hands. Each theme dresses them; children are drawn on top. */
function Keeper({ robe = "#f6efe0", vest = "#1d2b52", sleeve = "#e8dfca", children = <path d="M207 146 h10" stroke="#e3b04a" strokeWidth="3" strokeLinecap="round" /> }: { robe?: string; vest?: string; sleeve?: string; children?: ReactNode }) {
  return (
      <g className="sf-keeper">
        <path d="M128 176 C128 138 146 126 180 126 S232 138 232 176Z" fill={robe} />
        <path d="M144 176 C143 146 150 131 164 128 L180 152 L196 128 C210 131 217 146 216 176Z" fill={vest} />
        <path d="M166 127 L180 151 L194 127 L188 121 H172Z" fill="#fff" />
        <path d="M171 104 H189 V122 Q180 131 171 122Z" fill="#a9683f" />
        <ellipse cx="180" cy="90" rx="20" ry="24" fill="#bf7b4d" />
        <ellipse cx="160.500" cy="92" rx="3.500" ry="5.500" fill="#b06f43" /><ellipse cx="199.500" cy="92" rx="3.500" ry="5.500" fill="#b06f43" />
        <path d="M159 88 C156 62 172 58 184 60 C200 60 204 74 201 88 C198 78 192 74 184 75 C174 77 163 76 159 88Z" fill="#1c1414" />
        <g className="sf-eyes" fill="#1c1414"><ellipse cx="172" cy="90" rx="2" ry="2.500" /><ellipse cx="188" cy="90" rx="2" ry="2.500" /></g>
        <path d="M168 84 q4 -3 8 -1 M184 83 q4 -2 8 1" stroke="#1c1414" strokeWidth="1.600" fill="none" strokeLinecap="round" />
        <path d="M172 102 Q180 110 188 102 Q180 105 172 102Z" fill="#fff" stroke="#7a3d23" strokeWidth="0.800" />
        <path d="M131 170 C140 158 158 158 172 164 L172 176 H131Z M229 170 C220 158 202 158 188 164 L188 176 H229Z" fill={sleeve} />
        <path d="M180 136 C174 142 171 156 172 168 H188 C189 156 186 142 180 136Z" fill="#bf7b4d" /><path d="M180 138 V168" stroke="#8d5430" strokeWidth="1.400" />
        {children}
      </g>
  );
}

/** Basic: shelves, a lamp and a counter. */
export function BasicScene() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-b-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5230" /><stop offset="1" stopColor="#4a2618" /></linearGradient>
        <radialGradient id="sf-b-glow"><stop offset="0" stopColor="#ffe0a0" stopOpacity="0.85" /><stop offset="1" stopColor="#ffe0a0" stopOpacity="0" /></radialGradient>
        <linearGradient id="sf-b-counter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8683a" /><stop offset="1" stopColor="#5a301b" /></linearGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-b-wall)" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <path key={i} d={`M${i * 45} 0 V190`} stroke="#2e160d" strokeOpacity="0.35" />)}
      {/* shelves with ledgers and ticket books */}
      {[["16", "#c8553d"], ["250", "#1f6f6a"]].map(([x, c]) => (
        <g key={x} transform={`translate(${x} 92)`}>
          <rect y="34" width="94" height="6" rx="2" fill="#2e160d" />
          {[0, 14, 26, 42, 56, 72].map((v, i) => <rect key={v} x={v + 2} y={i % 2 ? 8 : 2} width={i % 3 ? 10 : 12} height={i % 2 ? 26 : 32} rx="1.5" fill={i % 3 === 0 ? c : i % 3 === 1 ? "#e3b04a" : "#f1e0b8"} />)}
        </g>
      ))}
      <circle cx="180" cy="50" r="120" fill="url(#sf-b-glow)" className="sf-lamp" />
      <Keeper />
      <rect y="168" width="360" height="22" fill="url(#sf-b-counter)" /><rect y="166" width="360" height="4" fill="#e3b04a" />
      {/* brass bell */}
      <g transform="translate(262 166)"><path d="M-15 0 C-15 -18 15 -18 15 0Z" fill="#f3cd6c" /><rect x="-18" y="-1" width="36" height="4" rx="2" fill="#9b6a1f" /><circle cy="-16" r="3" fill="#f3cd6c" /><path d="M-8 -4 C-8 -11 -4 -13 0 -13" stroke="#fff7d6" strokeWidth="1.600" fill="none" /></g>
      <g transform="translate(78 166)"><rect x="-28" y="-7" width="56" height="7" rx="2" fill="#7a1f2b" /><rect x="-24" y="-13" width="50" height="6" rx="2" fill="#1f6f6a" /><rect x="-26" y="-6" width="52" height="2" fill="#f1e0b8" /></g>
    </svg>
  );
}


const Diya = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><circle cy="-13" r="15" fill="#ffb83d" opacity="0.28" /><path className="sf-flame" d="M0 -24C6 -16 6 -8 0 -6C-6 -8 -6 -16 0 -24Z" fill="#ffd54a" /><path d="M0 -17C3 -13 3 -9 0 -8C-3 -9 -3 -13 0 -17Z" fill="#fff7d0" /><path d="M-15 -6Q0 -2 15 -6Q12 6 0 6T-15 -6Z" fill="#c8552a" stroke="#ffd98a" strokeWidth="1.200" /></g>
);

/** A string of marigolds, hanging straight down. */
const Marigolds = ({ x, n }: { x: number; n: number }) => (
  <g className="sf-hang">{Array.from({ length: n }, (_, i) => <g key={i}><circle cx={x} cy={i * 13} r="8" fill={i % 2 ? "#ffc21f" : "#ff8412"} /><circle cx={x} cy={i * 13} r="3.500" fill={i % 2 ? "#ff9d0a" : "#e35d05"} /></g>)}</g>
);

/** Diwali: a rangoli wall, marigold strings, a star lantern, sweets and rows of lamps. */
export function DiwaliScene() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-d-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a1d6b" /><stop offset="1" stopColor="#35093f" /></linearGradient>
        <radialGradient id="sf-d-glow"><stop offset="0" stopColor="#ffcf5e" stopOpacity="0.8" /><stop offset="1" stopColor="#ffcf5e" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-d-wall)" />
      <circle cx="180" cy="96" r="130" fill="url(#sf-d-glow)" className="sf-lamp" />
      <g className="sf-turn">
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M180 96C166 70 170 38 180 22C190 38 194 70 180 96Z" fill={i % 2 ? "#ff5fa2" : "#ffb52e"} stroke="#fff1c9" strokeWidth="1.200" transform={`rotate(${i * 30} 180 96)`} />)}
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx="180" cy="13" r="4" fill="#38d0b4" transform={`rotate(${i * 30 + 15} 180 96)`} />)}
      </g>
      <circle cx="180" cy="96" r="40" fill="#6d1560" stroke="#fff1c9" strokeWidth="2" />
      <Marigolds x={28} n={12} /><Marigolds x={332} n={12} />
      {/* star lantern */}
      <g className="sf-hang"><path d="M286 0V62" stroke="#ffd98a" strokeWidth="1.500" /><path d="M286 58l9 17 19 1-13 14 5 19-20-8-20 8 5-19-13-14 19-1z" fill="#ff7a1a" stroke="#ffe7a8" strokeWidth="2" /><circle cx="286" cy="88" r="9" fill="#fff2b8" /><path d="M276 110v18M286 108v24M296 110v18" stroke="#ff5fa2" strokeWidth="3" strokeLinecap="round" /></g>
      {/* a plate of sweets */}
      <g transform="translate(82 166)">{[[-24, -9], [-8, -9], [8, -9], [24, -9], [-16, -22], [0, -22], [16, -22], [-8, -35], [8, -35], [0, -47]].map(([x, y]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="8.500" fill="#f2a01d" /><circle cx={(x ?? 0) - 2} cy={(y ?? 0) - 3} r="2" fill="#ffdf8c" /></g>)}<path d="M-40 -3H40L32 4H-32Z" fill="#ffd66e" /></g>
      <Keeper robe="#ff9a1f" vest="#a3123f" sleeve="#ffb54f">
        <path d="M157 84C150 56 168 46 184 47C202 48 210 62 203 84C192 73 170 73 157 84Z" fill="#e01f63" /><path d="M156 82C166 66 190 60 205 74M160 68C172 54 192 54 206 64" stroke="#ffd98a" strokeWidth="2.500" fill="none" /><circle cx="180" cy="66" r="4" fill="#ffe28a" />
        <path d="M160 130Q180 176 200 130" fill="none" stroke="#ffc21f" strokeWidth="7" strokeDasharray="1 7" strokeLinecap="round" />
      </Keeper>
      <rect y="168" width="360" height="22" fill="#8c1449" /><rect y="166" width="360" height="4" fill="#ffd05c" />
      {[32, 134, 226, 276, 328].map((x) => <Diya key={x} x={x} y={164} s={0.85} />)}
    </svg>
  );
}

const Gift = ({ x, w, h, c, r }: { x: number; w: number; h: number; c: string; r: string }) => (
  <g transform={`translate(${x} 167)`}><rect x={-w / 2} y={-h} width={w} height={h} rx="2" fill={c} /><rect x="-3" y={-h} width="6" height={h} fill={r} /><path d={`M0 ${-h}c-14 -13 -17 1 0 0c17 1 14 -13 0 0`} fill="none" stroke={r} strokeWidth="3" /></g>
);

/** Christmas: a lit tree, a fireplace with stockings, presents and falling snow. */
export function ChristmasScene() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-c-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c6a48" /><stop offset="1" stopColor="#0b3323" /></linearGradient>
        <radialGradient id="sf-c-glow"><stop offset="0" stopColor="#ffe5a8" stopOpacity="0.75" /><stop offset="1" stopColor="#ffe5a8" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-c-wall)" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${i * 30} 0V190`} stroke="#d8b45a" strokeOpacity="0.22" strokeWidth="6" />)}
      <circle cx="180" cy="80" r="120" fill="url(#sf-c-glow)" className="sf-lamp" />
      {/* tree */}
      <g transform="translate(80 0)">
        <rect x="-6" y="146" width="12" height="24" fill="#6b3f1f" />
        <path d="M0 58L28 96H14L38 126H20L46 156H-46L-20 126H-38L-14 96H-28Z" fill="#1f9152" stroke="#0c4f2d" strokeWidth="2" />
        <path d="M-17 95Q2 108 20 98M-27 124Q2 140 30 126M-36 152Q4 158 38 148" stroke="#ffd666" strokeWidth="2.500" fill="none" />
        {[[-6, 84, "#ff4d4d"], [9, 92, "#5ec8ff"], [-15, 112, "#ffd24a"], [6, 118, "#ff4d4d"], [20, 116, "#c68bff"], [-26, 142, "#5ec8ff"], [-4, 146, "#ffd24a"], [18, 142, "#ff4d4d"], [33, 150, "#5ec8ff"]].map(([x, y, c], i) => <circle key={i} className="sf-bulb" cx={x} cy={y} r="4.200" fill={String(c)} />)}
        <path d="M0 42l4.500 10 11 1-8.500 7.500 2.500 11L0 65.500-9.500 71.500l2.500-11-8.500-7.500 11-1z" fill="#ffe066" stroke="#c98a12" />
      </g>
      {/* fireplace */}
      <g transform="translate(284 0)">
        <rect x="-48" y="92" width="96" height="78" fill="#a8452f" /><path d="M-48 104H48M-48 118H-28M28 118H48M-48 132H-28M28 132H48M-48 146H-28M28 146H48" stroke="#6e2618" strokeWidth="2" />
        <rect x="-28" y="118" width="56" height="52" rx="26" fill="#2a0d08" /><path className="sf-flame" d="M0 126C16 142 16 158 0 166C-16 158 -16 142 0 126Z" fill="#ff8b1f" /><path d="M0 142C8 150 8 160 0 165C-8 160 -8 150 0 142Z" fill="#ffe27a" />
        <rect x="-54" y="86" width="108" height="9" rx="2" fill="#6b3a1e" /><path d="M-54 86q9 7 18 0t18 0t18 0t18 0t18 0t18 0" fill="#fff" />
        {[-36, 36].map((x) => <g key={x} transform={`translate(${x} 95)`}><path d="M-7 4H7V22C7 26 16 24 15 31C14 36 -7 36 -7 26Z" fill="#d6242c" /><rect x="-9" width="18" height="7" rx="2" fill="#fff" /></g>)}
      </g>
      <Keeper robe="#fff" vest="#b3151f" sleeve="#d3222c">
        <path d="M156 78C160 50 190 40 210 60C216 66 219 74 220 82C211 72 206 74 203 80Z" fill="#d3222c" /><rect x="152" y="73" width="56" height="11" rx="5.500" fill="#fff" /><circle cx="221" cy="86" r="7" fill="#fff" />
        <path d="M171 130L180 136L189 130V142L180 136L171 142Z" fill="#1f9152" />
      </Keeper>
      <rect y="168" width="360" height="22" fill="#7a2a1c" /><rect y="165" width="360" height="5" fill="#fff" />
      <Gift x={128} w={26} h={20} c="#2a7de1" r="#ffe066" /><Gift x={240} w={30} h={24} c="#ffd24a" r="#c81e2b" /><Gift x={50} w={24} h={18} c="#c81e2b" r="#fff" /><Gift x={322} w={24} h={18} c="#7d49c9" r="#ffe066" />
      <g className="sf-snow" fill="#fff">{Array.from({ length: 26 }, (_, i) => <circle key={i} cx={(i * 73) % 360} cy={(i * 47) % 190} r={1.4 + (i % 3) * 0.8} opacity="0.85" />)}{Array.from({ length: 26 }, (_, i) => <circle key={`u${i}`} cx={(i * 73) % 360} cy={((i * 47) % 190) - 190} r={1.4 + (i % 3) * 0.8} opacity="0.85" />)}</g>
    </svg>
  );
}

const Peacock = ({ flip }: { flip?: boolean }) => (
  <g transform={flip ? "translate(360 0) scale(-1 1)" : undefined}>
    <g className="sf-fan">{[-64, -42, -20, 2, 24, 46].map((a) => <g key={a} transform={`rotate(${a} 76 156)`}><path d="M76 156C65 128 66 98 76 86C86 98 87 128 76 156Z" fill="#12806b" stroke="#e9c35a" strokeWidth="1" /><ellipse cx="76" cy="100" rx="7.500" ry="9.500" fill="#e9c35a" /><circle cx="76" cy="101" r="5" fill="#1a3fa8" /></g>)}</g>
    <path d="M62 164C58 146 72 140 78 128C80 116 90 112 95 121L104 125L94 128C94 146 90 164 62 164Z" fill="#1f56c9" /><circle cx="90" cy="121" r="1.800" fill="#fff" /><path d="M86 113l-4 -9M89 112l0 -10M92 114l5 -8" stroke="#e9c35a" strokeWidth="1.500" />
  </g>
);

/** Royal palace: scalloped gold arches, peacocks, a throne, velvet curtains and a marble counter. */
export function PalaceScene() {
  const arch = (cx: number, w: number, top: number) => `M${cx - w} 170V${top + 44}q0 -14 ${w * 0.34} -16q0 -13 ${w * 0.33} -14q2 -9 ${w * 0.33} -14q${w * 0.31} 5 ${w * 0.33} 14q${w * 0.33} 1 ${w * 0.33} 14q${w * 0.34} 2 ${w * 0.34} 16V170Z`;
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-p-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0b98a" /><stop offset="1" stopColor="#c9785a" /></linearGradient>
        <linearGradient id="sf-p-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b1238" /><stop offset="1" stopColor="#8f2148" /></linearGradient>
        <linearGradient id="sf-p-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset="0.500" stopColor="#dca63a" /><stop offset="1" stopColor="#fbe08e" /></linearGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-p-wall)" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${15 + i * 30} 8l8 8-8 8-8-8z`} fill="none" stroke="#a3543c" strokeOpacity="0.55" />)}
      <path d={arch(74, 52, 46)} fill="url(#sf-p-in)" stroke="url(#sf-p-gold)" strokeWidth="5" /><path d={arch(286, 52, 46)} fill="url(#sf-p-in)" stroke="url(#sf-p-gold)" strokeWidth="5" />
      <Peacock /><Peacock flip />
      {/* throne */}
      <path d="M136 170V92C136 60 160 54 180 38C200 54 224 60 224 92V170Z" fill="#a3123f" stroke="url(#sf-p-gold)" strokeWidth="7" /><circle cx="180" cy="42" r="7" fill="#2fc9a5" stroke="#fff0b8" strokeWidth="2.500" />
      <Keeper robe="#fff3d6" vest="#c9992f" sleeve="#fbe6b4">
        <path d="M155 86C148 58 166 48 182 48C202 48 212 62 205 86C194 74 168 74 155 86Z" fill="#c2185b" /><path d="M154 84C166 70 192 66 207 78M158 70C170 58 194 56 207 68" stroke="#ffe08a" strokeWidth="3" fill="none" />
        <path d="M180 66C172 54 176 40 184 32C186 44 188 56 180 66Z" fill="#12806b" stroke="#ffe08a" /><circle cx="180" cy="68" r="5" fill="#35e0b5" stroke="#ffe08a" strokeWidth="2" />
        <path d="M168 82" /><path d="M164 130Q180 158 196 130M168 129Q180 148 192 129" fill="none" stroke="#fff" strokeWidth="3.500" strokeDasharray="0.500 4.500" strokeLinecap="round" />
        <path d="M172 97q4 -3 8 0q4 -3 8 0" stroke="#1c1414" strokeWidth="2.200" fill="none" strokeLinecap="round" />
      </Keeper>
      {/* curtains */}
      <path d="M0 0H44C42 50 30 86 14 104C22 130 18 160 12 190H0Z" fill="#8f1237" /><path d="M360 0H316C318 50 330 86 346 104C338 130 342 160 348 190H360Z" fill="#8f1237" /><path d="M10 100q12 8 14 -4M350 100q-12 8 -14 -4" stroke="#ffd66e" strokeWidth="5" fill="none" /><path d="M14 0C16 44 12 80 8 100M346 0C344 44 348 80 352 100" stroke="#5e0a24" strokeWidth="3" fill="none" />
      <rect y="168" width="360" height="22" fill="#fff4e2" /><rect y="165" width="360" height="5" fill="#dca63a" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${15 + i * 30} 173l6 6-6 6-6-6z`} fill={i % 2 ? "#12806b" : "#c2185b"} />)}
    </svg>
  );
}

/** Neon night: a dark city wall, glowing signs, and a shopkeeper in bright shades. */
export function NeonScene() {
  return (
    <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sf-n-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b0630" /><stop offset="0.700" stopColor="#3b0f63" /><stop offset="1" stopColor="#8a1a75" /></linearGradient>
        <linearGradient id="sf-n-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe95c" /><stop offset="1" stopColor="#ff2e93" /></linearGradient>
      </defs>
      <rect width="360" height="190" fill="url(#sf-n-wall)" />
      <circle cx="180" cy="96" r="64" fill="url(#sf-n-sun)" /><path d="M110 104H250M110 116H250M110 129H250M110 143H250" stroke="#3b0f63" strokeWidth="5" />
      <path d="M0 170V118H22V98H46V128H64V84H86V122H108V104H126V170ZM360 170V112H340V92H312V126H296V78H272V116H252V102H234V170Z" fill="#12082e" />
      <g fill="#35f0ff">{[[8, 126], [30, 106], [70, 94], [76, 108], [92, 132], [114, 114], [240, 112], [258, 126], [280, 90], [286, 104], [318, 102], [346, 122]].map(([x, y]) => <rect key={`${x}`} x={x} y={y} width="4" height="5" opacity="0.8" />)}</g>
      {/* glowing ticket and lightning */}
      <g className="sf-glow" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <g stroke="#ff3fa4"><path d="M46 70H108V82a7 7 0 0 0 0 14V108H46V96a7 7 0 0 0 0-14Z" strokeWidth="9" opacity="0.28" /><path d="M46 70H108V82a7 7 0 0 0 0 14V108H46V96a7 7 0 0 0 0-14Z" strokeWidth="3" /></g>
        <path d="M77 78l3.500 7.500 8 1-6 5.500 1.500 8-7-4-7 4 1.500-8-6-5.500 8-1z" stroke="#ffe95c" strokeWidth="2.500" />
        <g stroke="#35f0ff"><path d="M290 62L268 94H284L274 122L306 84H288L298 62Z" strokeWidth="9" opacity="0.28" /><path d="M290 62L268 94H284L274 122L306 84H288L298 62Z" strokeWidth="3" /></g>
      </g>
      <Keeper robe="#1a1440" vest="#0d0a24" sleeve="#2a1f5c">
        <path d="M144 176C143 146 150 131 164 128L180 152L196 128C210 131 217 146 216 176" fill="none" stroke="#35f0ff" strokeWidth="2.500" />
        <path d="M160 84H200V90C200 99 184 99 181 90H179C176 99 160 99 160 90Z" fill="#ff3fa4" stroke="#fff" strokeWidth="1.500" /><path d="M165 88h8M186 88h8" stroke="#fff" strokeWidth="1.800" opacity="0.8" />
        <path d="M158 92C150 50 210 50 202 92" fill="none" stroke="#35f0ff" strokeWidth="4" /><rect x="152" y="84" width="10" height="18" rx="5" fill="#35f0ff" /><rect x="198" y="84" width="10" height="18" rx="5" fill="#35f0ff" />
      </Keeper>
      <rect y="168" width="360" height="22" fill="#0c0724" /><rect y="165" width="360" height="4" fill="#35f0ff" /><path d="M0 180H360" stroke="#ff3fa4" strokeWidth="2.500" strokeDasharray="26 12" className="sf-run" />
    </svg>
  );
}

const Burst = ({ x, y, r, c }: { x: number; y: number; r: number; c: string }) => (
  <g className="sf-burst" stroke={c} strokeWidth="2.500" strokeLinecap="round">{Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5; return <path key={i} d={`M${x + Math.cos(a) * r * 0.4} ${y + Math.sin(a) * r * 0.4}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`} />; })}</g>
);

export const DiwaliCrown = () => (
  <svg className="sf__crown" viewBox="0 0 360 64" aria-hidden="true"><Burst x={52} y={24} r={21} c="#ffd24a" /><Burst x={308} y={22} r={21} c="#ff6fb0" /><Burst x={118} y={16} r={12} c="#5ee6d0" /><Burst x={242} y={16} r={12} c="#b79bff" />{[60, 100, 140, 220, 260, 300].map((x) => <Diya key={x} x={x} y={58} s={0.75} />)}<Diya x={180} y={56} s={1.35} /></svg>
);
export const ChristmasCrown = () => (
  <svg className="sf__crown" viewBox="0 0 360 64" aria-hidden="true"><path d="M14 64C16 46 40 44 52 50C64 36 94 38 104 48C120 34 146 36 156 46H204C214 36 240 34 256 48C266 38 296 36 308 50C320 44 344 46 346 64Z" fill="#fff" /><path d="M14 64C40 56 60 62 84 58S140 62 180 58S250 62 276 58S330 56 346 64Z" fill="#cfe6f7" /><g transform="translate(180 34)"><circle r="21" fill="none" stroke="#1f9152" strokeWidth="11" /><circle r="21" fill="none" stroke="#6fd08f" strokeWidth="3" strokeDasharray="3 8" />{[20, 90, 160, 230, 310].map((a) => <circle key={a} cx={Math.cos((a * Math.PI) / 180) * 21} cy={Math.sin((a * Math.PI) / 180) * 21} r="3.500" fill="#ff4d4d" />)}<path d="M0 20c-20 -14 -22 10 0 0c22 10 20 -14 0 0M-2 22l-9 11M2 22l9 11" stroke="#d3222c" strokeWidth="4" fill="none" /></g></svg>
);
export const PalaceCrown = () => {
  const dome = (x: number, s: number) => <g key={x} transform={`translate(${x} 62) scale(${s})`}><path d="M-24 0C-34 -20 -10 -28 0 -44C10 -28 34 -20 24 0Z" fill="#fff0d2" stroke="#dca63a" strokeWidth="2.500" /><path d="M-10 0C-14 -18 -4 -28 0 -44C4 -28 14 -18 10 0" fill="none" stroke="#dca63a" strokeWidth="1.500" /><path d="M0 -44V-56" stroke="#dca63a" strokeWidth="2.500" /><path className="sf-flag" d="M0 -57L15 -52L0 -47Z" fill="#c2185b" /></g>;
  return <svg className="sf__crown" viewBox="0 0 360 64" aria-hidden="true">{dome(50, 0.72)}{dome(115, 0.72)}{dome(245, 0.72)}{dome(310, 0.72)}{dome(180, 1.05)}<path d="M8 64V56H352V64Z" fill="#f0b98a" stroke="#dca63a" strokeWidth="2" /></svg>;
};
export const NeonCrown = () => (
  <svg className="sf__crown" viewBox="0 0 360 64" aria-hidden="true"><g className="sf-glow" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M40 62C70 6 290 6 320 62" stroke="#ff3fa4" strokeWidth="10" opacity="0.25" /><path d="M40 62C70 6 290 6 320 62" stroke="#ff3fa4" strokeWidth="3.500" /><path d="M66 62C96 24 264 24 294 62" stroke="#35f0ff" strokeWidth="3.500" /><path d="M180 26l5 10.500 11.500 1.500-8.500 8 2 11.500-10-5.500-10 5.500 2-11.500-8.500-8L175 36.500z" fill="#2a1150" stroke="#ffe95c" strokeWidth="3" /></g></svg>
);
