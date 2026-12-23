/* Small coloured pictures for the header and its menu. Decorative: the words beside them carry the meaning. */

export const ShopArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M5 14h22v14H5z" fill="#fff1cf" /><path d="M8 18h7v10H8z" fill="#8d2335" /><path d="M18 18h6v5h-6z" fill="#5cc4e0" />
    <path d="M6 4h20l3 9H3z" fill="#e4503c" /><path d="M10.5 4h4L13 13H7.600zM18 4h4l2.5 9H19z" fill="#fff" />
    <path d="M3 13h26c0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0C8.2 17.5 3 17.5 3 13z" fill="#c3291d" />
  </svg>
);

export const MapArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M3 9l8-3 10 3 8-3v18l-8 3-10-3-8 3z" fill="#bfe58f" /><path d="M11 6l10 3v18l-10-3z" fill="#8fd08a" /><path d="M3 20c6-4 9 2 14-2s6-6 12-5" stroke="#4fb9dc" strokeWidth="3" fill="none" />
    <path d="M20 20c-2.500-4.500-6-6.500-6-10.500a6 6 0 0 1 12 0c0 4-3.500 6-6 10.500z" fill="#ff6b4a" stroke="#fff" strokeWidth="1.300" /><circle cx="20" cy="9.500" r="2.200" fill="#fff" />
  </svg>
);

export const WalletArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 5l17-2 2 8H8z" fill="#ffd05c" /><path d="M10 8l12-1.300" stroke="#b3261c" strokeWidth="2" strokeLinecap="round" /><rect x="3" y="9" width="26" height="19" rx="4" fill="#1f9d8b" /><path d="M3 15h26" stroke="#157365" strokeWidth="2" /><rect x="20" y="16" width="11" height="7" rx="3.500" fill="#c8f560" /><circle cx="24" cy="19.500" r="1.500" fill="#0c4a45" />
  </svg>
);

export const SavedArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <g transform="rotate(-10 16 16)"><path d="M3 9h26v4.500a2.5 2.5 0 0 0 0 5V23H3v-4.500a2.5 2.5 0 0 0 0-5z" fill="#ffd05c" /><path d="M11 10v12" stroke="#96610f" strokeWidth="1.6" strokeDasharray="2 2" /><path d="M20 11l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#b3261c" /></g>
  </svg>
);

export const BellArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="26.5" r="3" fill="#b8791c" /><path d="M16 4a8.5 8.5 0 0 0-8.5 8.500c0 6-2.5 8-3 10.500h23c-.5-2.5-3-4.5-3-10.500A8.5 8.5 0 0 0 16 4z" fill="#ffd05c" /><path d="M12 9.500a5 5 0 0 0-1.5 4" stroke="#fff8df" strokeWidth="2" strokeLinecap="round" fill="none" /><path d="M4 23h24" stroke="#d6962c" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const LanguageArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M3 4h17v14H10l-4 4v-4H3z" fill="#5cc4e0" /><path d="M13 12h16v13h-2v4l-4-4H13z" fill="#fff1cf" />
    <text x="8.5" y="14.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#06303d">A</text><text x="21" y="22.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#6d1826">अ</text>
  </svg>
);

export const StatusArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle className="guide__light" cx="16" cy="16" r="11" fill="currentColor" opacity="0.3" /><circle cx="16" cy="16" r="6.5" fill="currentColor" />
  </svg>
);

export const HomeArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M6 14h20v14H6z" fill="#fff1cf" /><path d="M16 3 2 15.500l2.500 2.500L16 8l11.500 10 2.500-2.500z" fill="#5cc4e0" /><path d="M13 19h6v9h-6z" fill="#8d2335" />
  </svg>
);

export const TicketPlusArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M2 7h25v5a2.500 2.500 0 0 0 0 5v5H2v-5a2.500 2.500 0 0 0 0-5z" fill="#ffd05c" /><path d="M9 8v13" stroke="#96610f" strokeWidth="1.600" strokeDasharray="2 2" /><path d="M13 12h9M13 17h6" stroke="#b3261c" strokeWidth="2" strokeLinecap="round" />
    <circle cx="24" cy="23" r="7" fill="#17855a" stroke="#070b14" strokeWidth="1.500" /><path d="M24 19.500v7M20.500 23h7" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" />
  </svg>
);

export const CallArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M8 4c2-1 3.500 0 4.500 2l1.500 3.500c.6 1.500 0 2.500-1.500 3.500 1.200 3 3.500 5.300 6.500 6.500 1-1.500 2-2.100 3.500-1.500L26 19.500c2 1 3 2.500 2 4.500-1.500 3-4 4.500-7 4C12 26.500 5.500 20 4 11c-.5-3 1-5.500 4-7z" fill="#4fcf8e" /><path d="M19 5a8.500 8.500 0 0 1 8 8M19 10a4 4 0 0 1 3.500 3.500" stroke="#ffe3a1" strokeWidth="2.200" fill="none" strokeLinecap="round" />
  </svg>
);

export const BookArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7 3h19v26H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="#b3261c" /><path d="M8 24h18v3H8a1.500 1.500 0 0 1 0-3z" fill="#fff1cf" /><path d="M11 8h10v7H11z" fill="#ffd05c" /><path d="M8 3v20" stroke="#7d1420" strokeWidth="1.600" />
  </svg>
);

export const ReceiptIconArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M6 3h20v26l-3.300-2.500L19.300 29 16 26.500 12.700 29l-3.400-2.500L6 29z" fill="#fff1cf" /><path d="M10 9h12M10 14h12M10 19h7" stroke="#b98f3f" strokeWidth="2.200" strokeLinecap="round" /><path d="M10 9h5" stroke="#c3291d" strokeWidth="2.200" strokeLinecap="round" />
  </svg>
);

export const StockArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect x="7" y="4" width="21" height="13" rx="2" fill="#8b83e8" /><rect x="5" y="9" width="21" height="13" rx="2" fill="#e27a9e" /><rect x="3" y="14" width="21" height="13" rx="2" fill="#ffd05c" /><path d="M8 15v11" stroke="#96610f" strokeWidth="1.600" strokeDasharray="2 2" /><path d="M12 20.500h8" stroke="#6d1826" strokeWidth="2.400" strokeLinecap="round" />
  </svg>
);

export const CreditArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="13" cy="13" r="10" fill="#ffd05c" /><circle cx="13" cy="13" r="7.500" fill="none" stroke="#b8791c" strokeWidth="1.400" /><path d="M9.500 8.500h7M9.500 11.500h7M10 8.500c6 0 6 6 0 6l5 4.500" stroke="#7a4a08" strokeWidth="1.700" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="23" cy="23" r="7" fill="#17855a" stroke="#070b14" strokeWidth="1.500" /><path d="M20 21.500h6l-2-2M26 24.500h-6l2 2" stroke="#fff" strokeWidth="1.700" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const HoldArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M4 8h24v20H4z" fill="#f0a03c" /><path d="M7 11h18v14H7z" fill="#fff1cf" /><path d="M10 16h12M10 20.500h7" stroke="#b98f3f" strokeWidth="2" strokeLinecap="round" />
    <circle cx="16" cy="7" r="5" fill="#c3291d" /><circle cx="14.500" cy="5.500" r="1.500" fill="#ffb3a8" />
  </svg>
);

export const GearArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <g fill="#ffd05c">{[0, 45, 90, 135].map((a) => <rect key={a} x="13" y="3" width="6" height="26" rx="2" transform={`rotate(${a} 16 16)`} />)}<circle cx="16" cy="16" r="9.500" /></g><circle cx="16" cy="16" r="4.500" fill="#23274f" />
  </svg>
);

export const LawArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M15 5h2v21h-2zM9 26h14v3H9z" fill="#ffd05c" /><path d="M6 9h20" stroke="#ffd05c" strokeWidth="2.400" strokeLinecap="round" /><circle cx="16" cy="6" r="2.500" fill="#ffd05c" /><path d="M7 9 3 18M7 9l4 9M25 9l-4 9M25 9l4 9" stroke="#fff1cf" strokeWidth="1.200" /><path d="M2 18h10a5 5 0 0 1-10 0zM20 18h10a5 5 0 0 1-10 0z" fill="#5cc4e0" />
  </svg>
);

export const OfficeArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 3 28 8v8c0 7-5 11-12 13C9 27 4 23 4 16V8z" fill="#8d2335" stroke="#ffd05c" strokeWidth="2" /><circle cx="16" cy="13" r="3.500" fill="#fff1cf" /><path d="M9.500 22c0-4 3-5.500 6.500-5.500s6.500 1.500 6.500 5.500z" fill="#fff1cf" />
  </svg>
);
