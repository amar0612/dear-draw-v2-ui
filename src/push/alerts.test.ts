import { describe, expect, it, vi } from "vitest";
import { drawOf, makeResult, stubApi } from "../test/fixtures";
import type { RealtimeSource } from "../api/realtime";
import { availabilityOf, createDemoAlerts, createServerAlerts, type PushPlatform } from "./alerts";

function platform(over: Partial<PushPlatform> = {}, perm: NotificationPermission = "default") {
  const store = new Map<string, string>();
  let permission = perm;
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "P", auth: "A" } }), unsubscribe: vi.fn(async () => true) };
  let current: typeof sub | null = null;
  const pushManager = {
    getSubscription: vi.fn(async () => current),
    subscribe: vi.fn(async () => (current = sub))
  };
  const p: PushPlatform = {
    isIos: false,
    isStandalone: false,
    hasPush: true,
    permission: () => permission,
    requestPermission: vi.fn(async (): Promise<NotificationPermission> => (permission = "granted")),
    registration: async () => ({ pushManager }) as unknown as ServiceWorkerRegistration,
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v), removeItem: (k) => void store.delete(k) },
    ...over
  };
  return { p, pushManager, sub };
}

describe("alerts availability", () => {
  it("asks iPhone and iPad users to add the app to the Home Screen first", () => {
    expect(availabilityOf(platform({ isIos: true, isStandalone: false }).p)).toBe("ios-install");
    expect(availabilityOf(platform({ isIos: true, isStandalone: true }).p)).toBe("ready");
    expect(availabilityOf(platform({ hasPush: false }).p)).toBe("unsupported");
    expect(availabilityOf(platform({}, "denied").p)).toBe("blocked");
  });
});

describe("server alerts", () => {
  const KEY = "BA".padEnd(87, "x");

  it("subscribes with the VAPID key and registers the subscription and topics", async () => {
    const { p, pushManager } = platform();
    const fetch = vi.fn(async () => new Response("{}", { status: 200 }));
    const alerts = createServerAlerts({ pushUrl: "https://push.example.test/", vapidPublicKey: KEY, platform: p, fetch: fetch as unknown as typeof globalThis.fetch });
    expect(await alerts.current()).toEqual([]);
    await alerts.enable(["nl-dear-8pm"]);
    expect(p.requestPermission).toHaveBeenCalled();
    const args = pushManager.subscribe.mock.calls[0] as unknown as [{ userVisibleOnly: boolean; applicationServerKey: Uint8Array }];
    expect(args[0].userVisibleOnly).toBe(true);
    expect(args[0].applicationServerKey).toHaveLength(65);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://push.example.test/subscriptions");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual({ subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "P", auth: "A" } }, topics: ["nl-dear-8pm"] });
    expect(await alerts.current()).toEqual(["nl-dear-8pm"]);
  });

  it("explains a refused permission and a full service, and unsubscribes on turn off", async () => {
    const blocked = platform();
    blocked.p.requestPermission = async () => "denied";
    const a = createServerAlerts({ pushUrl: "https://push.example.test", vapidPublicKey: KEY, platform: blocked.p, fetch: vi.fn() });
    await expect(a.enable(["nl-dear-1pm"])).rejects.toMatchObject({ kind: "blocked" });

    const { p, sub } = platform();
    const fetch = vi.fn(async () => new Response(null, { status: 503 }));
    const b = createServerAlerts({ pushUrl: "https://push.example.test", vapidPublicKey: KEY, platform: p, fetch: fetch as unknown as typeof globalThis.fetch });
    await expect(b.enable(["nl-dear-1pm"])).rejects.toThrow(/full/);
    await b.disable();
    const [, init] = fetch.mock.calls[1] as unknown as [string, RequestInit];
    expect(init.method).toBe("DELETE");
    expect(sub.unsubscribe).toHaveBeenCalled();
  });
});

describe("demo alerts", () => {
  it("shows a demo alert without numbers when a subscribed draw is published, and nothing otherwise", async () => {
    const { p } = platform();
    let emit: (id: string) => void = () => undefined;
    const realtime: RealtimeSource = { subscribe: (l) => ((emit = (id) => l({ draw_id: id })), () => undefined) };
    const published = makeResult({ draw_id: "nl-dear-1pm:2026-12-10" });
    const api = stubApi({ draw: drawOf("published", published.draw_id), result: published });
    const show = vi.fn(async () => undefined);
    const alerts = createDemoAlerts({ api, realtime, platform: p, show });
    await alerts.enable(["nl-dear-1pm"]);
    emit(published.draw_id);
    await vi.waitFor(() => expect(show).toHaveBeenCalledTimes(1));
    expect(show).toHaveBeenCalledWith({
      title: "Demo · Nagaland Dear 1 PM result is out",
      body: "Provisional result, still being confirmed. Tap to open the full result sheet. Synthetic data, not a real result.",
      url: "/draws/nl-dear-1pm%3A2026-12-10",
      tag: "nl-dear-1pm:2026-12-10"
    });

    await alerts.enable(["nl-dear-8pm"]);
    emit(published.draw_id);
    await alerts.disable();
    emit(published.draw_id);
    await new Promise((r) => setTimeout(r, 20));
    expect(show).toHaveBeenCalledTimes(1);
  });

  it("never alerts for a draw that is not published", async () => {
    const { p } = platform({}, "granted");
    let emit: (id: string) => void = () => undefined;
    const realtime: RealtimeSource = { subscribe: (l) => ((emit = (id) => l({ draw_id: id })), () => undefined) };
    const show = vi.fn(async () => undefined);
    const alerts = createDemoAlerts({ api: stubApi({ draw: drawOf("under_review"), result: makeResult() }), realtime, platform: p, show });
    await alerts.enable(["nl-dear-1pm"]);
    emit("nl-dear-1pm:2026-12-09");
    await new Promise((r) => setTimeout(r, 20));
    expect(show).not.toHaveBeenCalled();
  });
});
