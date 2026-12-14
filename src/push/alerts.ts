import type { DearDrawApi } from "../api/client";
import type { RealtimeSource } from "../api/realtime";
import { toDrawView } from "../domain/drawView";
import { alertFor, type AlertMessage } from "./message";

/**
 * Result alerts (Web Push). Two implementations behind one interface:
 * - server: subscribes with PushManager and registers the subscription with
 *   the push worker (workers/push), which sends real notifications;
 * - demo: in mock mode, shows a local notification when a synthetic result is
 *   published. Nothing leaves the browser.
 */
export type Availability = "ready" | "ios-install" | "unsupported" | "blocked";

export interface AlertsClient {
  demo: boolean;
  availability(): Availability;
  /** Topics (draw definition ids) this browser is subscribed to. */
  current(): Promise<string[]>;
  enable(topics: string[]): Promise<string[]>;
  disable(): Promise<void>;
}

export class AlertsError extends Error {
  constructor(public readonly kind: "blocked" | "unsupported" | "server", message: string) {
    super(message);
  }
}

/** Browser features alerts depend on; injectable for tests. */
export interface PushPlatform {
  isIos: boolean;
  /** Opened from the Home Screen (needed for Web Push on iPhone and iPad). */
  isStandalone: boolean;
  hasPush: boolean;
  permission(): NotificationPermission;
  requestPermission(): Promise<NotificationPermission>;
  registration(): Promise<ServiceWorkerRegistration | null>;
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
}

export function detectPlatform(w: Window & { Notification?: typeof Notification } = window): PushPlatform {
  const nav = w.navigator as Navigator & { standalone?: boolean };
  const ua = nav.userAgent ?? "";
  const isIos = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  const isStandalone = nav.standalone === true || !!w.matchMedia?.("(display-mode: standalone)").matches;
  const hasPush = "serviceWorker" in nav && "PushManager" in w && "Notification" in w;
  return {
    isIos,
    isStandalone,
    hasPush,
    permission: () => w.Notification?.permission ?? "denied",
    requestPermission: () => w.Notification?.requestPermission() ?? Promise.resolve("denied"),
    registration: async () => {
      if (!("serviceWorker" in nav)) return null;
      const existing = await nav.serviceWorker.getRegistration();
      return existing ?? null;
    },
    storage: safeStorage(w)
  };
}

/** localStorage, or an in-memory stand-in where it is unavailable (private mode, sandboxed frames). */
function safeStorage(w: Window): PushPlatform["storage"] {
  try {
    const s = w.localStorage;
    s.getItem("dd.probe");
    return s;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

export function availabilityOf(p: PushPlatform): Availability {
  // Web Push on iPhone and iPad works only for an app added to the Home Screen (iOS 16.4+). It is free.
  if (p.isIos && !p.isStandalone) return "ios-install";
  if (!p.hasPush) return "unsupported";
  if (p.permission() === "denied") return "blocked";
  return "ready";
}

const TOPICS_KEY = "dd.alerts.topics";

function readTopics(p: PushPlatform): string[] {
  try {
    const v = JSON.parse(p.storage.getItem(TOPICS_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

async function ensurePermission(p: PushPlatform): Promise<void> {
  const a = availabilityOf(p);
  if (a === "ios-install" || a === "unsupported") throw new AlertsError("unsupported", "This browser cannot show alerts.");
  const perm = p.permission() === "granted" ? "granted" : await p.requestPermission();
  if (perm !== "granted") throw new AlertsError("blocked", "Notifications are blocked for this site.");
}

function urlB64ToBytes(b64u: string): Uint8Array {
  const pad = "=".repeat((4 - (b64u.length % 4)) % 4);
  const bin = atob(b64u.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function createServerAlerts(opts: { pushUrl: string; vapidPublicKey: string; platform: PushPlatform; fetch?: typeof fetch }): AlertsClient {
  const { platform: p } = opts;
  const doFetch = opts.fetch ?? ((i: RequestInfo | URL, init?: RequestInit) => fetch(i, init));
  const base = opts.pushUrl.replace(/\/+$/, "");
  const subscription = async () => (await p.registration())?.pushManager.getSubscription() ?? null;
  return {
    demo: false,
    availability: () => availabilityOf(p),
    async current() {
      if (availabilityOf(p) !== "ready" || p.permission() !== "granted") return [];
      return (await subscription()) ? readTopics(p) : [];
    },
    async enable(topics) {
      await ensurePermission(p);
      const reg = await p.registration();
      if (!reg) throw new AlertsError("unsupported", "The app is not installed in this browser yet. Reload and try again.");
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(opts.vapidPublicKey) as unknown as BufferSource }));
      const res = await doFetch(`${base}/subscriptions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), topics })
      });
      if (!res.ok) throw new AlertsError("server", res.status === 503 ? "Alerts are full right now. Try again later." : "Could not turn on alerts. Try again.");
      p.storage.setItem(TOPICS_KEY, JSON.stringify(topics));
      return topics;
    },
    async disable() {
      const sub = await subscription();
      if (sub) {
        await doFetch(`${base}/subscriptions`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
        await sub.unsubscribe();
      }
      p.storage.removeItem(TOPICS_KEY);
    }
  };
}

/** Shows a notification through the service worker when there is one, so a tap opens the result. */
export async function showLocal(p: PushPlatform, msg: AlertMessage): Promise<void> {
  const reg = await p.registration();
  const options: NotificationOptions = { body: msg.body, tag: msg.tag, icon: "/icons/icon-192.png", data: { url: msg.url } };
  if (reg) return reg.showNotification(msg.title, options);
  const n = new Notification(msg.title, options);
  n.onclick = () => {
    window.focus();
    window.location.assign(msg.url);
  };
}

export function createDemoAlerts(opts: { api: DearDrawApi; realtime: RealtimeSource | null; platform: PushPlatform; show?: (msg: AlertMessage) => Promise<void> }): AlertsClient {
  const { platform: p } = opts;
  const show = opts.show ?? ((m: AlertMessage) => showLocal(p, m));
  let unsubscribe: (() => void) | null = null;
  const listen = () => {
    if (unsubscribe || !opts.realtime) return;
    unsubscribe = opts.realtime.subscribe((e) => void deliver(e.draw_id));
  };
  const deliver = async (draw_id: string) => {
    const topics = readTopics(p);
    if (topics.length === 0 || p.permission() !== "granted") return;
    try {
      const detail = await opts.api.getDraw(draw_id);
      const view = toDrawView(detail);
      if (view.kind !== "published" || !topics.includes(view.result.definition_id)) return;
      await show(alertFor(view.result, true));
    } catch {
      // A demo alert is best effort.
    }
  };
  if (readTopics(p).length > 0) listen();
  return {
    demo: true,
    availability: () => availabilityOf(p),
    async current() {
      return p.permission() === "granted" ? readTopics(p) : [];
    },
    async enable(topics) {
      await ensurePermission(p);
      p.storage.setItem(TOPICS_KEY, JSON.stringify(topics));
      listen();
      return topics;
    },
    async disable() {
      p.storage.removeItem(TOPICS_KEY);
      unsubscribe?.();
      unsubscribe = null;
    }
  };
}
