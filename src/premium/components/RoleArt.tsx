import { FREE_RADIUS_KM } from "../geo";

/**
 * Pictures for the two sign-in cards, drawn in SVG so they cost no image
 * download. Decorative only: the ticket numbers are made up.
 */

const PINS: [number, number][] = [[112, 62], [148, 128], [232, 124], [250, 90], [86, 112]];

/** A night map: your position, the free circle, nearby shops, and one that has the number. */
export function BuyerArt() {
  return (
    <svg className="role-art" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="ra-zone"><stop offset="0" stopColor="#62d3e6" stopOpacity="0.34" /><stop offset="1" stopColor="#62d3e6" stopOpacity="0.07" /></radialGradient>
        <linearGradient id="ra-land" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#13294a" /><stop offset="1" stopColor="#0b1530" /></linearGradient>
      </defs>
      <rect width="360" height="180" fill="url(#ra-land)" />
      <path d="M-10 26 C60 40 70 90 20 130 S-10 180 -10 180Z" fill="#17443f" />
      <path d="M300 -10 C282 40 338 70 318 110 S352 160 340 190 H380 V-10Z" fill="#0f4a6b" />
      <g fill="none" stroke="#2b4673" strokeLinecap="round">
        <path strokeWidth="7" d="M-10 98 C80 84 150 104 210 88 S320 60 370 76" />
        <path strokeWidth="6" d="M196 -10 C184 50 206 110 190 190" />
        <path strokeWidth="3" d="M40 -10 L96 190 M118 -10 L134 190 M262 -10 L246 190 M-10 42 L300 26 M-10 148 L330 138 M60 70 L190 56 M200 116 L320 108" />
      </g>
      <circle className="role-art__ping" cx="180" cy="94" r="82" />
      <circle cx="180" cy="94" r="82" fill="url(#ra-zone)" stroke="#62d3e6" strokeWidth="1.5" strokeDasharray="5 5" />
      {PINS.map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M0 0 C-9 -10 -9 -21 0 -21 S9 -10 0 0Z" fill="#62d3e6" />
          <circle cy="-13" r="3" fill="#0b1530" />
        </g>
      ))}
      <circle cx="180" cy="94" r="11" fill="#fff" opacity="0.2" />
      <circle cx="180" cy="94" r="6" fill="#fff" stroke="#2f8fff" strokeWidth="3" />
      <g className="role-art__find">
        <path d="M218 82 C205 68 205 51 218 51 S231 68 218 82Z" fill="#ebcd8a" />
        <circle cx="218" cy="62" r="4.5" fill="#1a1307" />
        <rect x="170" y="14" width="96" height="28" rx="9" fill="#ebcd8a" />
        <path d="M212 41 h12 l-6 7z" fill="#ebcd8a" />
        <text x="218" y="33" textAnchor="middle" className="role-art__num" fill="#1a1307">83X 08866</text>
      </g>
      <g>
        <rect x="156" y="152" width="48" height="19" rx="9.5" fill="#0b1530" stroke="#62d3e6" strokeOpacity="0.6" />
        <text x="180" y="165.5" textAnchor="middle" className="role-art__km" fill="#9be6f2">{FREE_RADIUS_KM} km</text>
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
