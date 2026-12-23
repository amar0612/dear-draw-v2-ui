import { useSyncExternalStore } from "react";

/** Who is signed in on this phone. The password is never kept. */
export interface Session {
  signedIn: boolean;
  phone?: string;
  access?: string;
  refresh?: string;
  /** When `access` stops working (ms). */
  until?: number;
  /** This phone, once trusted. Kept after signing out, so signing in again is shorter. */
  device?: { id: string; secret: string };
}
const KEY = "dd.account.v1";
let state: Session | null = null;
const listeners = new Set<() => void>();

function read(): Session {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Session | null;
    return s && typeof s === "object" ? { ...s, signedIn: s.signedIn === true } : { signedIn: false };
  } catch { return { signedIn: false }; }
}
export const session = (): Session => (state ??= read());
export function setSession(next: Session) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
  listeners.forEach((l) => l());
}
/** Signs out here, but this phone stays known. */
export const forget = () => { const { device, phone } = session(); setSession({ signedIn: false, ...(device ? { device } : {}), ...(phone ? { phone } : {}) }); };
export const resetSession = () => { state = null; };
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useSession = () => useSyncExternalStore(subscribe, session, session);
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === KEY) { state = null; listeners.forEach((l) => l()); } });
