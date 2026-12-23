/* Small coloured pictures for the header and its menu. Decorative: the words beside them carry the meaning. */

export const ShopArt = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M5 14h22v14H5z" fill="#fff1cf" /><path d="M8 18h7v10H8z" fill="#8d2335" /><path d="M18 18h6v5h-6z" fill="#5cc4e0" />
    <path d="M6 4h20l3 9H3z" fill="#e4503c" /><path d="M10.5 4h4L13 13H7.600zM18 4h4l2.5 9H19z" fill="#fff" />
    <path d="M3 13h26c0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0 0 4.5-5.2 4.5-5.2 0C8.2 17.5 3 17.5 3 13z" fill="#c3291d" />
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
