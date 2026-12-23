/**
 * Pictures for the two sign-in cards, drawn in SVG so they cost no image
 * download. Decorative only: the ticket numbers are made up.
 */

/** One small shop on the street. */
function Shop({ x, w, y, cloth, wall, win, star }: { x: number; w: number; y: number; cloth: string; wall: string; win: string; star?: boolean }) {
  const n = 6;
  const s = (w + 12) / n;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={158 - y} fill={wall} />
      <rect x={-4} y={-22} width={w + 8} height={22} rx="4" fill={star ? "#6d1826" : "#171038"} stroke={star ? "#ffd05c" : cloth} strokeWidth="2" />
      <path d={`M${w / 2 - 26} -11H${w / 2 - 10}M${w / 2 + 10} -11H${w / 2 + 26}`} stroke={star ? "#ffe3a1" : "#fff"} strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      <path transform={`translate(${w / 2} -11)`} d="M0 -7l2 4.500 5 .5-3.700 3.300 1.100 4.900L0 3.700l-4.400 2.500 1.100-4.900L-7 -2l5-.5z" fill="#ffd05c" />
      <rect x="8" y="20" width={w - 16} height={104 - y} fill={win} />
      <path d={`M10 27H${w - 10}`} stroke="#8a5a1a" />
      {[0.13, 0.67].map((f) => <rect key={f} x={w * f} y="27" width={w * 0.2} height="12" rx="1.500" fill={star ? "#ffd05c" : "#fffaf0"} />)}
      <path d={`M${w / 2 - 14} ${122 - y}q0 -10 14 -10t14 10z`} fill={star ? "#1d2b52" : "#7d2a5c"} /><circle cx={w / 2} cy={108 - y} r="7.500" fill="#b5754a" />
      <path d={`M${w / 2 - 8} ${107 - y}q0 -9 8 -9t8 9q-4 -4 -8 -4t-8 4z`} fill="#1c1018" /><path d={`M${w / 2 - 3} ${111 - y}q3 2.500 6 0`} stroke="#fff" strokeWidth="1.400" fill="none" strokeLinecap="round" />
      <rect x="2" y={124 - y} width={w - 4} height="34" fill={star ? "#8a4b24" : "#2a1c4e"} /><rect x="0" y={121 - y} width={w} height="5" fill={cloth} />
      {Array.from({ length: n }, (_, i) => <path key={i} d={`M${-6 + i * s} 0h${s}v13a${s / 2} 7 0 0 1 ${-s} 0z`} fill={i % 2 ? "#fff3d6" : cloth} />)}
    </g>
  );
}

/** A bazaar street in the evening: three lit shops, and a shopper whose phone leads to the one with their number. */
export function BuyerArt() {
  return (
    <svg className="role-art" viewBox="0 0 360 212" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="ra-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#150d43" /><stop offset="0.550" stopColor="#5b2a86" /><stop offset="1" stopColor="#ff8a5c" /></linearGradient>
        <linearGradient id="ra-road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4b3566" /><stop offset="1" stopColor="#1a1233" /></linearGradient>
        <radialGradient id="ra-warm"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.8" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="160" fill="url(#ra-sky)" />
      {[[24, 40], [70, 22], [112, 48], [250, 46], [292, 20], [338, 42], [146, 16], [216, 20]].map(([x, y]) => <circle key={x} className="role-art__star" cx={x} cy={y} r="1.600" fill="#fff" />)}
      <path d="M0 160V96h18V80q12-18 24 0v16h20V72h26v30h20V84l14-14 14 14v76zM360 160V96h-18V80q-12-18-24 0v16h-20V72h-26v30h-20V84l-14-14-14 14v76z" fill="#2a1558" />
      <circle className="role-art__glow" cx="180" cy="100" r="104" fill="url(#ra-warm)" />
      <Shop x={10} w={90} y={82} cloth="#19a7b8" wall="#3a2668" win="#ffcf80" />
      <Shop x={260} w={90} y={82} cloth="#e0528f" wall="#3a2668" win="#ffcf80" />
      <Shop x={122} w={116} y={74} cloth="#d9432f" wall="#6b3a20" win="#ffe2a0" star />
      <rect y="156" width="360" height="56" fill="url(#ra-road)" /><path d="M0 157H360" stroke="#ffcf80" strokeWidth="2" opacity="0.6" />
      <ellipse cx="180" cy="168" rx="80" ry="10" fill="url(#ra-warm)" />
      {/* lights across the street */}
      <path d="M0 8Q90 40 180 20T360 8" fill="none" stroke="#0d0730" strokeWidth="1.500" />
      {[[30, 17], [66, 24.500], [102, 27], [258, 14], [294, 13], [330, 11]].map(([x, y], i) => <g key={x} className="role-art__bulb"><circle cx={x} cy={(y ?? 0) + 5} r="9" fill={["#ffd05c", "#ff7eb0", "#6ff0ff"][i % 3]} opacity="0.3" /><circle cx={x} cy={(y ?? 0) + 5} r="3.500" fill={["#ffe9a8", "#ffb3d0", "#c4faff"][i % 3]} /></g>)}
      {/* the way to the shop */}
      <path className="role-art__way" d="M104 196C136 206 180 200 180 166" fill="none" stroke="#6ff0ff" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 10" />
      {/* the number they want */}
      <g className="role-art__find">
        <path d="M122 4H238V13a6 6 0 0 0 0 12V36H188L180 45L172 36H122V25a6 6 0 0 0 0-12Z" fill="#ffe39a" stroke="#b97f1c" strokeWidth="2" />
        <text x="180" y="26" textAnchor="middle" className="role-art__num role-art__num--big" fill="#2b1804">83X 08866</text>
      </g>
      {/* shopper */}
      <g className="role-art__walk" transform="translate(74 0)">
        <ellipse cx="0" cy="205" rx="26" ry="4" fill="#0c0720" opacity="0.6" />
        <path d="M-6 170L-13 201M6 170L12 201" stroke="#27407e" strokeWidth="9" strokeLinecap="round" /><path d="M-17 204h10M9 204h11" stroke="#fff3d6" strokeWidth="5" strokeLinecap="round" />
        <path d="M-14 181C-16 150 -13 132 0 131C13 132 16 150 14 181Z" fill="#ff9d2e" /><path d="M-2 131V160" stroke="#c96a08" strokeWidth="2" />
        <path d="M-12 134L12 172" stroke="#4b2080" strokeWidth="4" /><rect x="5" y="164" width="17" height="17" rx="4" fill="#7d49c9" />
        <path d="M9 140Q20 154 31 148" stroke="#ff9d2e" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="32" cy="147" r="4.500" fill="#b5754a" />
        <circle cx="38" cy="140" r="15" fill="#6ff0ff" opacity="0.28" /><rect x="33" y="130" width="11" height="19" rx="2.500" fill="#0c1030" stroke="#6ff0ff" strokeWidth="1.800" /><path d="M38.500 144c-4-5-4-9 0-9s4 4 0 9z" fill="#ffd05c" />
        <rect x="-4" y="122" width="8" height="11" fill="#a5673d" /><ellipse cx="2" cy="112" rx="11.500" ry="13" fill="#b5754a" /><path d="M-12 116C-16 94 6 90 13 104C6 104 2 104 -2 108C-3 114 -7 120 -12 116Z" fill="#1c1018" /><circle cx="8" cy="112" r="1.500" fill="#1c1018" /><path d="M5 118q3 2.500 6 0" stroke="#5e2f18" strokeWidth="1.500" fill="none" strokeLinecap="round" />
      </g>
      {/* scooter */}
      <g transform="translate(286 0)">
        <ellipse cx="0" cy="205" rx="36" ry="4" fill="#0c0720" opacity="0.6" /><circle cx="-22" cy="195" r="9" fill="#120a28" stroke="#c9cde8" strokeWidth="3" /><circle cx="23" cy="195" r="9" fill="#120a28" stroke="#c9cde8" strokeWidth="3" />
        <path d="M-24 190L-17 158M-24 157h12" stroke="#c9cde8" strokeWidth="4" strokeLinecap="round" /><path d="M-20 166L-14 188H2C4 176 12 172 30 174C36 178 36 186 32 190H14C6 200 -12 198 -20 192Z" fill="#19a7b8" /><rect x="4" y="165" width="28" height="7" rx="3.500" fill="#2b1440" /><circle cx="-21" cy="164" r="4" fill="#ffe9a8" />
      </g>
    </svg>
  );
}

const STALL: { x: number; y: number; n: string; sold?: boolean }[] = [
  { x: 22, y: 78, n: "37Y 81111" }, { x: 130, y: 78, n: "45B 20917", sold: true }, { x: 238, y: 78, n: "62K 73350" },
  { x: 76, y: 120, n: "93Z 15922", sold: true }, { x: 184, y: 120, n: "58D 44806" }
];

/** A ticket stall at dusk: striped awning, bulbs, and tickets on the line with some sold. */
export function SellerArt() {
  return (
    <svg className="role-art" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ra-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b3420" /><stop offset="1" stopColor="#1d1526" /></linearGradient>
        <radialGradient id="ra-bulb"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="180" fill="url(#ra-wall)" />
      <path d="M-5 74 Q180 84 365 74 M-5 116 Q180 126 365 116" stroke="#d6b46c" strokeOpacity="0.5" fill="none" />
      {[60, 180, 300].map((x) => (
        <g key={x} className="role-art__bulb">
          <circle cx={x} cy="62" r="46" fill="url(#ra-bulb)" />
          <path d={`M${x} 34 V56`} stroke="#1d1526" strokeWidth="2" />
          <circle cx={x} cy="60" r="5" fill="#fff0c2" />
        </g>
      ))}
      {STALL.map(({ x, y, n, sold }) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <rect width="100" height="32" rx="5" fill={sold ? "#3a2c35" : "#fbf1d8"} />
          <path d="M20 4 V28" stroke={sold ? "#6b5964" : "#c9a55b"} strokeDasharray="2 3" />
          <rect x="44" y="-5" width="6" height="11" rx="2" fill="#d6b46c" />
          <text x="60" y="21" textAnchor="middle" className="role-art__num" fill={sold ? "#a08e98" : "#2a1c08"}>{n}</text>
          {sold ? <g><circle cx="100" cy="-1" r="8" fill="#5fd7a5" /><path d="M96 -1 l3 3 5 -6" stroke="#0b2a1d" strokeWidth="2" fill="none" /></g> : null}
        </g>
      ))}
      <rect y="162" width="360" height="18" fill="#3b2418" />
      <rect y="162" width="360" height="2" fill="#d6b46c" opacity="0.6" />
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${i * 36} -2 h36 v26 a18 12 0 0 1 -36 0z`} fill={i % 2 ? "#f4e3bd" : "#c8553d"} />
      ))}
      <rect width="360" height="5" fill="#1a1307" opacity="0.35" />
    </svg>
  );
}
