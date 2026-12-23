import { useSyncExternalStore } from "react";
import type { Ask } from "./asks";
import type { PracticeCheck } from "./check/practice";
import type { Pt } from "./geo";
import type { Visit } from "./myPlace";
import type { StockBatch } from "./receipt";

/**
 * Premium demo state, kept in this browser only. There is no account, no
 * server and no payment: "sign in", "unlock" and "pass" are simulated.
 */

export type Role = "seller" | "customer";

export interface NameAnswer { from: string; to: string; at: number; ok: boolean; reason?: string }

export interface SellerProfile {
  name: string;
  phone: string;
  /** A new name the seller has asked for. Customers see `name` until an admin approves it. */
  nameRequest?: { name: string; at: number; status: "waiting" | "declined"; reason?: string } | null;
  /** The admin's past answers, newest first. */
  nameLog?: NameAnswer[];
  loc: Pt | null;
  /** The demo's shop check. Customers see the shop only once it is checked. */
  check?: PracticeCheck | null;
  /** The shop is open: customers can see it and its stock. Only Go live opens it (see shopOpen.ts). */
  sharing: boolean;
  /** Why the shop closed by itself, shown to the seller. */
  closedNote?: string | null;
  /** The seller has gone live before, so the setup steps are done. */
  hasOpened?: boolean;
  /** Store front theme. */
  theme?: string;
  /** The seller has marked the whole shop out of stock. */
  outOfStock?: boolean;
  batches: StockBatch[];
  /** When the seller last changed their shop or stock (ms). */
  updatedAt?: number;
}

export interface PremiumState {
  version: 1;
  /** Which demo map the saved positions belong to; positions from another map are dropped. */
  area?: string;
  role: Role | null;
  seller: SellerProfile;
  customer: {
    /** Where the customer is: from GPS while the map is open, or the demo's fixed place. */
    home: Pt | null;
    /** What `home` follows. Nothing when location is off. */
    place?: "gps" | "demo" | null;
    /** The areas the customer was in during the last day, to about 1 km (myPlace.ts). */
    visits?: Visit[];
    /** zone id -> unlocked until (ms) */
    unlocked: Record<string, number>;
    passUntil: number | null;
  };
  /** Customers' questions about a number (asks.ts). */
  asks?: Ask[];
}

/** Sellers' stock records are kept for three months, then deleted. */
export const RETENTION_DAYS = 90;
/** A zone unlock lasts a week; the state pass a month. */
export const ZONE_UNLOCK_DAYS = 7;
export const PASS_DAYS = 30;
/** Prices shown in the demo. No payment is taken. */
export const DEMO_ZONE_PRICE = 51;
export const DEMO_PASS_PRICE = 199;

const KEY = "dd.premium.v1";
/** The demo map in use: the whole of Cooch Behar district. */
export const DEMO_AREA = "cooch-behar-district";

const EMPTY: PremiumState = {
  version: 1,
  role: null,
  area: DEMO_AREA,
  seller: { name: "", phone: "", loc: null, sharing: false, outOfStock: false, batches: [] },
  customer: { home: null, unlocked: {}, passUntil: null },
  asks: []
};

/** Saved positions from an earlier demo map would land in the wrong place: clear them. */
function migrate(s: PremiumState): PremiumState {
  if (s.area === DEMO_AREA) return s;
  return { ...s, area: DEMO_AREA, seller: { ...s.seller, loc: null }, customer: { ...s.customer, home: null, visits: [] } };
}

function prune(s: PremiumState, now: number): PremiumState {
  const cutoff = new Date(now - RETENTION_DAYS * 86400_000).toISOString().slice(0, 10);
  const unlocked = Object.fromEntries(Object.entries(s.customer.unlocked).filter(([, until]) => until > now));
  return {
    ...s,
    asks: (s.asks ?? []).filter((a) => a.at > now - 2 * 86400_000),
    seller: { ...s.seller, batches: s.seller.batches.filter((b) => b.drawDate >= cutoff) },
    customer: { ...s.customer, visits: (s.customer.visits ?? []).filter((v) => v.at > now - 86400_000), unlocked, passUntil: s.customer.passUntil && s.customer.passUntil > now ? s.customer.passUntil : null }
  };
}

/** Pages for someone signed in. */
export const isDashboard = (path: string) => /^\/premium\/(seller|tickets|today|prizes|credit|calls|on-hold|shop-ledger|explore|ledger)/.test(path);

const IN = "dd.in";
/**
 * Closing the app signs the person out. Who is signed in is kept only in this
 * tab, and read back only when the same tab was refreshed, or was put to sleep
 * by the phone (as when its camera opens).
 */
function stillIn(): Role | null {
  try {
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload" && !(document as Document & { wasDiscarded?: boolean }).wasDiscarded) return null;
    const r = sessionStorage.getItem(IN);
    return r === "seller" || r === "customer" ? r : null;
  } catch {
    return null;
  }
}

class PremiumStore {
  private state: PremiumState;
  private listeners = new Set<() => void>();

  constructor(private storage: Storage | undefined) {
    let loaded = EMPTY;
    try {
      const raw = storage?.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PremiumState;
        if (parsed.version === 1) loaded = migrate({ ...EMPTY, ...parsed, seller: { ...EMPTY.seller, ...parsed.seller }, customer: { ...EMPTY.customer, ...parsed.customer } });
      }
    } catch {
      loaded = EMPTY;
    }
    // The app was closed or reloaded, so the shop starts closed until the seller taps Go live,
    // and the customer's place is asked of the phone again.
    this.state = prune({ ...loaded, role: stillIn(), seller: { ...loaded.seller, sharing: false }, customer: { ...loaded.customer, home: loaded.customer.place === "demo" ? loaded.customer.home : null } }, Date.now());
  }

  get = () => this.state;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  update(fn: (s: PremiumState) => PremiumState) {
    const prev = this.state;
    let next = fn(prev);
    if (next.seller !== prev.seller) next = { ...next, seller: { ...next.seller, updatedAt: Date.now() } };
    this.state = prune(next, Date.now());
    try {
      this.storage?.setItem(KEY, JSON.stringify({ ...this.state, role: null }));
      if (this.state.role) sessionStorage.setItem(IN, this.state.role); else sessionStorage.removeItem(IN);
    } catch {
      // Storage full or blocked: keep the state for this visit only.
    }
    for (const l of this.listeners) l();
  }

  /** Another tab changed the demo: take its state, so both sides stay live. */
  reload() {
    try {
      const raw = this.storage?.getItem(KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PremiumState;
      if (parsed.version !== 1) return;
      this.state = prune(migrate({ ...EMPTY, ...parsed, role: this.state.role, seller: { ...EMPTY.seller, ...parsed.seller }, customer: { ...EMPTY.customer, ...parsed.customer } }), Date.now());
      for (const l of this.listeners) l();
    } catch {
      // unreadable: keep what we have
    }
  }

  reset() {
    this.update(() => EMPTY);
  }
}

let store: PremiumStore | null = null;

export function premiumStore(): PremiumStore {
  if (!store) {
    const s = new PremiumStore(typeof localStorage === "undefined" ? undefined : localStorage);
    store = s;
    if (typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key === KEY && store === s) s.reload();
      });
    }
  }
  return store;
}

export function resetPremiumStore(storage?: Storage) {
  store = new PremiumStore(storage);
}

export function usePremium(): PremiumState {
  const s = premiumStore();
  return useSyncExternalStore(s.subscribe, s.get, s.get);
}
