import { AWNING } from "../storefront/themes";

/** One shop on the map: a dot from afar, a little stall close up. Drawn in screen pixels around the spot it stands on. */
export function StallPin({ theme = "basic", own, hit, left, name }: { theme?: string | undefined; own: boolean; hit: boolean; left: number | undefined; name: string | null }) {
  const [a, b] = AWNING[theme] ?? ["#e8543f", "#fff4dc"];
  const text = !left ? "" : left > 99 ? "99+" : String(left);
  return (
    <>
      <circle r="23" cy="-12" fill="transparent" />
      <g className="dm-dot"><circle r="5.500" fill={hit ? "#c8f560" : a} /></g>
      <g className="dm-stall" opacity={left === 0 ? 0.55 : 1}>
        {hit ? <circle className="dm-stall__ring" r="24" cy="-12" /> : null}
        <ellipse rx="15" ry="4" fill="#0b2a26" opacity="0.28" />
        <path d="M-12-15h24V0h-24z" fill="#fff8e8" /><path d="M-12-15h24v5h-24z" fill="#3c2a1e" opacity="0.22" /><path d="M-12-5h24v5h-24z" fill={b === "#fff" || b === "#fff4dc" ? a : b} />
        <path d="M-15-24h30l2 9a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0z" fill={a} />
        <path d="M-9.400-24h6l-.4 9a3.400 3.400 0 0 1-6.600 0zM3.400-24h6l1 9a3.400 3.400 0 0 1-6.600 0z" fill={b} />
        <path d="M-15-24h30l2 9a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0a3.400 3.400 0 0 1-6.800 0z" fill="none" stroke="#fff" strokeWidth="1.400" />
        {own ? <><path d="M0-24v-14" stroke="#fff" strokeWidth="2" /><path d="M1-38h13l-4 4 4 4H1z" fill="#c8f560" /></> : null}
        {text ? <g transform="translate(14 -27)"><rect x={-5 - text.length * 3.2} y="-8" width={10 + text.length * 6.4} height="16" rx="8" className="dm-count" /><text y="4" textAnchor="middle" fontSize="11">{text}</text></g> : null}
      </g>
      {name ? <text className="dm-stall__name" y="17" textAnchor="middle" fontSize="12.500">{name}</text> : null}
    </>
  );
}
