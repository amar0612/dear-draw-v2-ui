/**
 * Pictures for the two sign-in cards, drawn in SVG so they cost no image
 * download. Decorative only: the ticket numbers are made up.
 */

/** Bulbs strung across the top. */
const Lights = () => (
  <>
    <path d="M0 6Q90 30 180 14T360 6" fill="none" stroke="#0d0730" strokeWidth="1.500" />
    {[[26, 14], [66, 21], [106, 21], [146, 17], [220, 11], [262, 9], [304, 9], [342, 9]].map(([x, y], i) => <g key={x} className="role-art__bulb"><circle cx={x} cy={(y ?? 0) + 4} r="8" fill={["#ffd05c", "#ff7eb0", "#6ff0ff"][i % 3]} opacity="0.3" /><circle cx={x} cy={(y ?? 0) + 4} r="3" fill={["#ffe9a8", "#ffb3d0", "#c4faff"][i % 3]} /></g>)}
  </>
);

const Wheel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} -10)`}><g className="bike__wheel"><circle r="10" fill="#120a28" stroke="#c9cde8" strokeWidth="3" /><path d="M-7 0H7M0 -7V7" stroke="#8f95ba" strokeWidth="1.500" /></g></g>
);

/** A customer rides up to the shop, shows the number on their phone, and is handed the ticket. */
export function BuyerArt() {
  return (
    <svg className="role-art" viewBox="0 0 360 162" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ra-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#150d43" /><stop offset="0.600" stopColor="#5b2a86" /><stop offset="1" stopColor="#ff8a5c" /></linearGradient>
        <linearGradient id="ra-road" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4b3566" /><stop offset="1" stopColor="#1a1233" /></linearGradient>
        <radialGradient id="ra-warm"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="134" fill="url(#ra-sky)" />
      {[[22, 42], [58, 36], [98, 50], [134, 38], [176, 46]].map(([x, y]) => <circle key={x} className="role-art__star" cx={x} cy={y} r="1.500" fill="#fff" />)}
      <path d="M0 132V88h16V74q11-16 22 0v14h22V66h24v28h20V78l13-13 13 13v18h26V84h22v48z" fill="#2a1558" />
      {[[22, 98], [68, 78], [68, 94], [114, 96], [158, 96]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="6" height="8" fill="#ffcf80" opacity="0.7" />)}
      <circle className="role-art__glow" cx="274" cy="84" r="100" fill="url(#ra-warm)" />
      <rect y="130" width="360" height="32" fill="url(#ra-road)" /><path d="M0 131H360" stroke="#ffcf80" strokeWidth="2" opacity="0.6" /><path d="M0 152H360" stroke="#ffe9a8" strokeWidth="2" strokeDasharray="16 14" opacity="0.35" />
      {/* the shop */}
      <rect x="208" y="50" width="136" height="84" fill="#6b3a20" /><rect x="218" y="60" width="116" height="44" fill="#ffe2a0" />
      <path d="M220 66H332" stroke="#8a5a1a" />
      {[224, 296, 316].map((x) => <rect key={x} x={x} y="66" width="15" height="10" rx="1.500" fill={x === 296 ? "#ffd05c" : "#fffaf0"} />)}
      <rect x="202" y="24" width="148" height="20" rx="4" fill="#6d1826" stroke="#ffd05c" strokeWidth="2" />
      <text x="276" y="38" textAnchor="middle" className="role-art__sign" fill="#ffe3a1">Lucky Tickets</text>
      {/* the seller */}
      <path d="M252 106q0 -20 18 -20t18 20z" fill="#1d2b52" /><rect x="266" y="78" width="8" height="10" fill="#a5673d" /><ellipse cx="270" cy="71" rx="10" ry="11" fill="#b5754a" /><path d="M259 70c-2-17 24-17 22 0c-3-6-8-7-12-7s-8 2-10 7z" fill="#1c1018" /><circle cx="265" cy="72" r="1.300" fill="#1c1018" /><circle cx="272" cy="72" r="1.300" fill="#1c1018" /><path d="M265 77q3.500 3 7 0" stroke="#5e2f18" strokeWidth="1.500" fill="none" strokeLinecap="round" />
      <g className="shop__hand"><path d="M257 94L226 99" stroke="#1d2b52" strokeWidth="8" strokeLinecap="round" /><circle cx="221" cy="99" r="4.500" fill="#b5754a" /></g>
      <rect x="208" y="106" width="136" height="28" fill="#8a4b24" /><rect x="202" y="102" width="148" height="6" rx="1" fill="#d9432f" /><path d="M222 114v14M250 114v14M278 114v14M306 114v14M332 114v14" stroke="#6b3a20" strokeWidth="2" />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${200 + i * 19} 44h19v10a9.500 6 0 0 1 -19 0z`} fill={i % 2 ? "#fff3d6" : "#d9432f"} />)}
      <Lights />
      {/* the customer on a scooter */}
      <g transform="translate(150 156)">
        <g className="bike">
          <ellipse cx="0" cy="0" rx="46" ry="3.500" fill="#0c0720" opacity="0.6" />
          <Wheel x={-28} /><Wheel x={30} />
          <path d="M30 -12L21 -50M14 -52h12" stroke="#c9cde8" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M27 -44L19 -16H-4C-6 -30 -14 -34 -34 -33C-42 -30 -42 -18 -38 -12H-17C-12 -5 10 -5 20 -10L34 -24Z" fill="#19a7b8" /><path d="M-38 -24H-14" stroke="#8ff2ff" strokeWidth="2" opacity="0.6" />
          <rect x="-36" y="-39" width="32" height="7" rx="3.500" fill="#2b1440" /><circle cx="28" cy="-42" r="4.500" fill="#ffe9a8" /><path d="M32 -44L62 -54V-30Z" fill="#ffe9a8" opacity="0.2" />
          <path d="M-18 -40L4 -38L7 -14" stroke="#27407e" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M4 -10h12" stroke="#fff3d6" strokeWidth="5" strokeLinecap="round" />
          <path d="M-28 -38C-29 -58 -24 -70 -12 -70C-3 -70 -4 -54 -8 -38Z" fill="#ff9d2e" />
          <path d="M-14 -62Q-2 -46 16 -51" stroke="#e08416" strokeWidth="7" fill="none" strokeLinecap="round" /><circle cx="17" cy="-51" r="4" fill="#b5754a" />
          <rect x="-15" y="-77" width="8" height="9" fill="#a5673d" /><ellipse cx="-8" cy="-85" rx="10" ry="11" fill="#b5754a" /><path d="M-21 -83C-23 -104 6 -104 5 -87L-3 -88C-9 -88 -12 -84 -13 -78C-18 -77 -21 -79 -21 -83Z" fill="#d9432f" /><path d="M-19 -91Q-8 -101 3 -92" stroke="#fff3d6" strokeWidth="2.500" fill="none" /><circle cx="-2" cy="-84" r="1.400" fill="#1c1018" /><path d="M-5 -78q3 2.500 6 0" stroke="#5e2f18" strokeWidth="1.500" fill="none" strokeLinecap="round" />
          <g className="bike__arm"><path d="M-14 -62Q6 -56 22 -68" stroke="#ff9d2e" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="25" cy="-69" r="4.500" fill="#b5754a" /><g className="bike__phone"><circle cx="30" cy="-77" r="15" fill="#6ff0ff" opacity="0.3" /><rect x="24" y="-89" width="12" height="21" rx="2.500" fill="#0c1030" stroke="#6ff0ff" strokeWidth="2" /><path d="M27 -82h6M27 -78h6M27 -74h4" stroke="#ffd05c" strokeWidth="1.500" /></g></g>
        </g>
      </g>
      {/* the number on the phone */}
      <g className="bike__ask"><path d="M124 22H222V52H190L182 61L176 52H124Z" fill="#fff" /><text x="173" y="42" textAnchor="middle" className="role-art__num role-art__num--big" fill="#0b2150">83X 08866</text></g>
      <g className="bike__ticket"><path d="M190 88h38v5a3 3 0 0 0 0 6v5h-38v-5a3 3 0 0 0 0-6z" fill="#ffe39a" stroke="#b97f1c" strokeWidth="1.500" /><text x="209" y="100" textAnchor="middle" className="role-art__tiny" fill="#2b1804">08866</text></g>
      <g className="bike__yes"><circle cx="173" cy="38" r="17" fill="#17663f" stroke="#7be8ad" strokeWidth="2.500" /><path d="M165 38l6 6 11 -12" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} d="M173 14v-7" stroke="#ffe39a" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} 173 38)`} />)}</g>
    </svg>
  );
}

const BOARD = ["37Y 81111", "45B 20917", "62K 73350", "93Z 15922", "58D 44806", "83X 08866"].map((t, i) => ({ s: t.slice(0, 3), n: t.slice(4), x: 100 + (i % 3) * 54, y: 34 + Math.floor(i / 3) * 34 }));
/** The number the customer hits. */
const HIT = 5;

/** The seller pins the day's numbers on the board; then a customer takes aim with a fairground air gun and hits one. */
export function SellerArt() {
  return (
    <svg className="role-art" viewBox="0 0 360 162" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ra-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b3420" /><stop offset="1" stopColor="#1d1526" /></linearGradient>
        <radialGradient id="ra-bulb"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.7" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="360" height="162" fill="url(#ra-wall)" />
      {[48, 180, 312].map((x) => <g key={x} className="role-art__bulb"><circle cx={x} cy="34" r="52" fill="url(#ra-bulb)" /><path d={`M${x} 16V26`} stroke="#1d1526" strokeWidth="2" /><circle cx={x} cy="29" r="4" fill="#fff0c2" /></g>)}
      {/* the board */}
      <rect x="88" y="24" width="180" height="82" rx="8" fill="#8a5a2c" /><rect x="93" y="29" width="170" height="72" rx="4" fill="#17503f" />
      {BOARD.map(({ s, n, x, y }, i) => (
        <g key={n} transform={`translate(${x} ${y})`}>
          <rect x="0" y="0" width="48" height="28" rx="4" fill="none" stroke="#7fb8a2" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
          <g className={`pin pin--${i}${i === HIT ? " pin--hit" : ""}`}><g className={i === HIT ? "pin__fall" : undefined}>
            <rect width="48" height="28" rx="4" fill="#fbf1d8" /><rect width="48" height="9" rx="4" fill={["#f6c65b", "#ff9ec0", "#8fe3f5"][i % 3]} /><circle cx="6" cy="4.500" r="2" fill="#d9432f" />
            <text x="24" y="7.500" textAnchor="middle" className="role-art__tiny" fill="#2a1c08">{s}</text><text x="24" y="22" textAnchor="middle" className="role-art__num" fill="#2a1c08">{n}</text>
          </g></g>
        </g>
      ))}
      {/* what the shot does */}
      <g transform="translate(232 82)">
        <g className="gun__aim"><circle r="13" fill="none" stroke="#ff4d3d" strokeWidth="2.500" /><path d="M0 -18V-8M0 18V8M-18 0H-8M18 0H8" stroke="#ff4d3d" strokeWidth="2.500" /></g>
        <g className="gun__burst">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M0 -9V-22" stroke={["#ffe39a", "#ff7eb0", "#6ff0ff"][i % 3]} strokeWidth="3.500" strokeLinecap="round" transform={`rotate(${i * 36})`} />)}<path d="M0 -12l3.500 8 8.500 .8-6.500 5.600 2 8.300L0 6.200l-7.500 4.500 2-8.300L-12 -3.200l8.500-.8z" fill="#ffe39a" /></g>
        <g className="gun__sold"><rect x="-25" y="-10" width="50" height="20" rx="4" fill="#17663f" stroke="#7be8ad" strokeWidth="2" /><text y="5" textAnchor="middle" className="role-art__num" fill="#fff">SOLD</text></g>
      </g>
      <circle className="gun__shot" cx="278" cy="90" r="3" fill="#ffe39a" />
      {/* the seller */}
      <g transform="translate(46 0)"><g className="pinner">
        <path d="M-17 162V130q0 -18 17 -18t17 18v32z" fill="#7d2a5c" /><rect x="-4" y="103" width="8" height="11" fill="#a5673d" /><ellipse cx="0" cy="95" rx="10.500" ry="12" fill="#b5754a" /><path d="M-11.500 95c-3-20 26-20 23 0c-3-6-7-8-11.500-8s-8.500 2-11.500 8z" fill="#1c1018" /><circle cx="-4" cy="97" r="1.400" fill="#1c1018" /><circle cx="5" cy="97" r="1.400" fill="#1c1018" /><path d="M-4 102q4.500 3.500 9 0" stroke="#5e2f18" strokeWidth="1.500" fill="none" strokeLinecap="round" />
        <path d="M-13 122L-22 142" stroke="#96386f" strokeWidth="8" strokeLinecap="round" />
        <g className="pinner__arm"><path d="M12 122L27 102" stroke="#96386f" strokeWidth="8" strokeLinecap="round" /><circle cx="29" cy="99" r="4.500" fill="#b5754a" /></g>
      </g></g>
      {/* the customer with the air gun */}
      <g transform="translate(322 0)"><g className="gunner">
        <g><path d="M-15 162V130q0 -18 16 -18t16 18v32z" fill="#19a7b8" /><rect x="-4" y="99" width="8" height="14" fill="#8f5733" /></g><ellipse cx="-1" cy="89" rx="10.500" ry="12" fill="#a5673d" /><path d="M-10 84C-11 68 15 68 13 90C12 96 9 99 6 99C6 90 2 84 -10 84Z" fill="#1c1018" /><circle cx="-7" cy="89" r="1.400" fill="#1c1018" /><path d="M-9 95q3 2 6 0" stroke="#4d2612" strokeWidth="1.500" fill="none" strokeLinecap="round" />
        <g className="gunner__gun"><path d="M-42 97.500L-2 102" stroke="#c9cde8" strokeWidth="4.500" strokeLinecap="round" /><path d="M-24 102L-2 104L13 112L15 103L-2 99Z" fill="#8a4b24" /><path d="M8 122Q-6 126 -18 105" stroke="#0f7f8d" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="-18" cy="105" r="4.500" fill="#a5673d" /><path className="gun__flash" d="M-44 97l-9 -9 1 6 -9 0 7 4 -5 6 8 -3z" fill="#ffd05c" /></g>
      </g></g>
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${i * 36} -2h36v14a18 9 0 0 1 -36 0z`} fill={i % 2 ? "#f4e3bd" : "#c8553d"} />)}
      <rect width="360" height="4" fill="#1a1307" opacity="0.35" />
    </svg>
  );
}
