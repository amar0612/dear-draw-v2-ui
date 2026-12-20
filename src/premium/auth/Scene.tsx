/**
 * Hill-country backdrop for the login screens, drawn in SVG so it costs no
 * image download: dawn for buyers, dusk with shop lights for sellers.
 */
export function Scene({ variant }: { variant: "customer" | "seller" }) {
  const dawn = variant === "customer";
  const sky = dawn ? ["#6f86b8", "#a9b6d8", "#e8c2b0", "#f3b58f"] : ["#141634", "#3a2f63", "#8a4e7a", "#e59a5a"];
  const hills = dawn ? ["#8ea2c9", "#6f86b3", "#536b99", "#3e5480", "#2c3e63"] : ["#4b3a6e", "#382c58", "#281f45", "#1c1636", "#120e26"];
  const lights = dawn
    ? []
    : [[60, 560], [92, 575], [140, 552], [230, 590], [262, 600], [310, 570], [330, 585], [180, 640], [70, 660], [290, 655]];
  return (
    <svg className="lg-scene" viewBox="0 0 360 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.38" stopColor={sky[1]} />
          <stop offset="0.52" stopColor={sky[2]} />
          <stop offset="0.6" stopColor={sky[3]} />
        </linearGradient>
        <radialGradient id={`sun-${variant}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={dawn ? "#fff1d6" : "#ffd29a"} stopOpacity="0.95" />
          <stop offset="1" stopColor={dawn ? "#fff1d6" : "#ffd29a"} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="800" fill={`url(#sky-${variant})`} />
      <circle cx={dawn ? 250 : 110} cy="455" r="90" fill={`url(#sun-${variant})`} />
      {!dawn ? (
        <g fill="#fff" opacity="0.7">
          {[[40, 60], [120, 110], [200, 40], [300, 90], [330, 180], [80, 200], [250, 160], [170, 230]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" />)}
        </g>
      ) : (
        <g fill="#5d6f98" opacity="0.35">
          <ellipse cx="80" cy="300" rx="70" ry="6" />
          <ellipse cx="270" cy="250" rx="90" ry="7" />
          <ellipse cx="200" cy="350" rx="60" ry="5" />
        </g>
      )}
      <path d="M0 470 L40 440 L80 455 L130 415 L175 445 L220 405 L270 440 L320 420 L360 445 V800 H0Z" fill={hills[0]} />
      <path d="M0 515 L50 480 L105 505 L160 470 L215 500 L265 468 L320 495 L360 480 V800 H0Z" fill={hills[1]} />
      <path d="M0 570 Q60 520 120 555 T240 545 T360 540 V800 H0Z" fill={hills[2]} />
      <path d="M0 640 Q90 585 180 625 T360 610 V800 H0Z" fill={hills[3]} />
      <path d="M0 720 Q120 665 230 705 T360 690 V800 H0Z" fill={hills[4]} />
      {dawn ? (
        <g fill="#e9eef8" opacity="0.55">
          <path d="M0 520 Q90 505 180 520 T360 515 V528 H0Z" />
          <path d="M0 600 Q120 588 240 602 T360 598 V610 H0Z" />
        </g>
      ) : (
        <g fill="#ffcf7a">{lights.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" opacity="0.9" />)}</g>
      )}
    </svg>
  );
}
