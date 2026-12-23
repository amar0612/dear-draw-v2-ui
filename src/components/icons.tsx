import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const IconHome = (p: P) => (<svg {...base} {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>);
export const IconSun = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>);
export const IconMoon = (p: P) => (<svg {...base} {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>);
export const IconHistory = (p: P) => (<svg {...base} {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></svg>);
export const IconCheck = (p: P) => (<svg {...base} {...p}><path d="M20 6 9 17l-5-5" /></svg>);
export const IconShieldCheck = (p: P) => (<svg {...base} {...p}><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>);
export const IconHourglass = (p: P) => (<svg {...base} {...p}><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" /></svg>);
export const IconAlert = (p: P) => (<svg {...base} {...p}><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" /></svg>);
export const IconSearchDoc = (p: P) => (<svg {...base} {...p}><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5" /><path d="M14 3v5h5M19 8v3" /><circle cx="16.5" cy="16.5" r="3" /><path d="m21 21-2.4-2.4" /></svg>);
export const IconBan = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg>);
export const IconQuestion = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01" /></svg>);
export const IconCloudCheck = (p: P) => (<svg {...base} {...p}><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 17.8 9.5 4.3 4.3 0 0 1 17.5 18z" /><path d="m9.5 13 2 2 3.5-3.7" /></svg>);
export const IconCloudOff = (p: P) => (<svg {...base} {...p}><path d="m3 3 18 18M8.5 8.6A5 5 0 0 0 7 18h10m3.5-1.5A4 4 0 0 0 17 10h-1a5 5 0 0 0-5-4" /></svg>);
export const IconFlask = (p: P) => (<svg {...base} {...p}><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" /><path d="M7.5 15h9" /></svg>);
export const IconChevronRight = (p: P) => (<svg {...base} {...p}><path d="m9 6 6 6-6 6" /></svg>);
export const IconChevronLeft = (p: P) => (<svg {...base} {...p}><path d="m15 6-6 6 6 6" /></svg>);
export const IconRefresh = (p: P) => (<svg {...base} {...p}><path d="M20 11a8 8 0 0 0-14.8-4M4 4v4h4M4 13a8 8 0 0 0 14.8 4M20 20v-4h-4" /></svg>);
export const IconPulse = (p: P) => (<svg {...base} {...p}><path d="M3 12h4l3-8 4 16 3-8h4" /></svg>);
export const IconSearch = (p: P) => (<svg {...base} {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const IconPlay = (p: P) => (<svg {...base} {...p}><path d="M7 4v16l13-8z" /></svg>);
export const IconClose = (p: P) => (<svg {...base} {...p}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const IconCrown = (p: P) => (<svg {...base} {...p}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /><path d="M5 19h14" /></svg>);
export const IconBookmark = (p: P) => (<svg {...base} {...p}><path d="M6 3h12v18l-6-4-6 4z" /></svg>);
export const IconTrash = (p: P) => (<svg {...base} {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>);
export const IconChevronUp = (p: P) => (<svg {...base} {...p}><path d="m6 15 6-6 6 6" /></svg>);
export const IconChevronDown = (p: P) => (<svg {...base} {...p}><path d="m6 9 6 6 6-6" /></svg>);
export const IconStore = (p: P) => (<svg {...base} {...p}><path d="M4 9 5.5 4h13L20 9M4 9h16M4 9v11h16V9M9 20v-6h6v6" /></svg>);
export const IconLayers = (p: P) => (<svg {...base} {...p}><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></svg>);
export const IconTrophy = (p: P) => (<svg {...base} {...p}><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8M10 18h4" /></svg>);
export const IconSheet = (p: P) => (<svg {...base} {...p}><path d="M8 5H6v15h12V5h-2M9 3h6v4H9zM9 13l2 2 4-4" /></svg>);
export const IconCredit = (p: P) => (<svg {...base} {...p}><path d="M5 4h11a2 2 0 0 1 2 2v3M5 4v16h5M5 4a1.5 1.5 0 0 0 0 3M9 9h5M9 13h1.5M21 16.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0M16.5 14.5v2l1.5 1" /></svg>);
export const IconGauge = (p: P) => (<svg {...base} {...p}><path d="M4 13h6V4H4zM14 20h6V4h-6zM4 20h6v-3H4z" /></svg>);
export const IconChart = (p: P) => (<svg {...base} {...p}><path d="M4 4v16h16M8 16v-4M12 16V8M16 16v-6" /></svg>);
export const IconExport = (p: P) => (<svg {...base} {...p}><path d="M12 4v11m-4-4 4 4 4-4M5 17v3h14v-3" /></svg>);

/** The Dear Draw mark: two half-rounded bars offset into a "D". Uses currentColor. */
export function BrandMark(p: P) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...p}>
      <path className="bm-top" d="M12 16H40A32 32 0 0 1 72 48H12Z" fill="currentColor" />
      <path className="bm-bot" d="M28 54H88A32 32 0 0 1 56 86H28Z" fill="currentColor" />
    </svg>
  );
}
export const IconBell = (p: P) => (<svg {...base} {...p}><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" /><path d="M10 19a2 2 0 0 0 4 0" /></svg>);
export const IconMap = (p: P) => (<svg {...base} {...p}><path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></svg>);
export const IconPin = (p: P) => (<svg {...base} {...p}><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>);
export const IconLock = (p: P) => (<svg {...base} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconUnlock = (p: P) => (<svg {...base} {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></svg>);
export const IconCamera = (p: P) => (<svg {...base} {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>);
export const IconPlus = (p: P) => (<svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>);
export const IconMinus = (p: P) => (<svg {...base} {...p}><path d="M5 12h14" /></svg>);
export const IconCrosshair = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="7" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>);
export const IconPhone = (p: P) => (<svg {...base} {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" /></svg>);
export const IconMessage = (p: P) => (<svg {...base} {...p}><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /><path d="M8 9h8M8 12.500h5" /></svg>);
export const IconSparkle = (p: P) => (<svg {...base} {...p}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>);
export const IconSunset = (p: P) => (<svg {...base} {...p}><path d="M3 18h18M5 21h14M7 18a5 5 0 0 1 10 0" /><path d="M12 9V3M9.5 5.5 12 3l2.5 2.5M4.2 11.2l1.4 1.4M19.8 11.2l-1.4 1.4" /></svg>);
export const IconMic = (p: P) => (<svg {...base} {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>);
export const IconUndo = (p: P) => (<svg {...base} {...p}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>);
export const IconLedger = (p: P) => (<svg {...base} {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 3v18M11 8h6M11 12h6M11 16h4" /></svg>);
export const IconCalendar = (p: P) => (<svg {...base} {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const IconSound = (p: P) => (<svg {...base} {...p}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11" /></svg>);
export const IconMute = (p: P) => (<svg {...base} {...p}><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z M16 9.5l5 5 M21 9.5l-5 5" /></svg>);
export const IconPencil = (p: P) => (<svg {...base} {...p}><path d="M4 20l1-5L16 4l4 4L9 19z" /><path d="m13.5 6.5 4 4" /></svg>);
export const IconArrow = (p: P) => (<svg {...base} {...p}><path d="m9 5 7 7-7 7" /></svg>);
export const IconGear = (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="3.200" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100" /></svg>);
