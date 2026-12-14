// @vitest-environment node
import { createECDH } from "node:crypto";
import { decrypt } from "http_ece";
import { describe, expect, it } from "vitest";
import { makeResult } from "../../../src/test/fixtures";
import { toB64u } from "../src/b64";
import { handle, type Env } from "../src/index";
import { runCron } from "../src/notify";
import { memoryStore } from "../src/store";
import type { Vapid } from "../src/webpush";

const NOW = new Date("2026-12-10T07:40:00Z"); // 10 minutes after the 1 PM draw

function browser(endpoint: string) {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = toB64u(crypto.getRandomValues(new Uint8Array(16)));
  return { ecdh, auth, json: { endpoint, keys: { p256dh: toB64u(ecdh.getPublicKey()), auth } } };
}

async function vapid(): Promise<Vapid> {
  const kp = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])) as CryptoKeyPair;
  return { publicKey: toB64u(await crypto.subtle.exportKey("raw", kp.publicKey)), privateKey: (await crypto.subtle.exportKey("jwk", kp.privateKey)).d!, subject: "mailto:t@example.invalid" };
}

const env = (v: Vapid): Env => ({
  DB: null as never,
  API_BASE_URL: "https://api.example.test",
  ALLOWED_ORIGINS: "https://app.example.test",
  TOPICS: "nl-dear-1pm,nl-dear-8pm",
  VAPID_PUBLIC_KEY: v.publicKey,
  VAPID_PRIVATE_KEY: v.privateKey,
  VAPID_SUBJECT: v.subject,
  MAX_SUBSCRIPTIONS: "3"
});

const req = (method: string, body?: unknown, origin = "https://app.example.test") =>
  new Request("https://push.example.test/subscriptions", { method, headers: { Origin: origin, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

describe("subscription endpoint", () => {
  it("stores a valid subscription with its topics and answers CORS for the app", async () => {
    const v = await vapid();
    const store = memoryStore();
    const b = browser("https://fcm.googleapis.com/fcm/send/one");
    const res = await handle(req("PUT", { subscription: b.json, topics: ["nl-dear-1pm"] }), env(v), store, NOW);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.test");
    expect(store.subs).toHaveLength(1);
    expect(store.topics.get(b.json.endpoint)).toBe(",nl-dear-1pm,");

    const del = await handle(req("DELETE", { endpoint: b.json.endpoint }), env(v), store, NOW);
    expect(del.status).toBe(204);
    expect(store.subs).toHaveLength(0);
  });

  it.each([
    ["a non-push host", { endpoint: "https://evil.example.com/x" }, ["nl-dear-1pm"]],
    ["plain http", { endpoint: "http://fcm.googleapis.com/fcm/send/x" }, ["nl-dear-1pm"]],
    ["an unknown topic", {}, ["kerala"]],
    ["no topics", {}, []]
  ])("refuses %s", async (_name, over, topics) => {
    const v = await vapid();
    const b = browser("https://fcm.googleapis.com/fcm/send/x");
    const res = await handle(req("PUT", { subscription: { ...b.json, ...over }, topics }), env(v), memoryStore(), NOW);
    expect(res.status).toBe(400);
  });

  it("refuses other sites and oversized bodies, and caps the number of subscriptions", async () => {
    const v = await vapid();
    const store = memoryStore();
    expect((await handle(req("PUT", {}, "https://other.example"), env(v), store, NOW)).status).toBe(403);
    expect((await handle(req("PUT", { pad: "x".repeat(5000) }), env(v), store, NOW)).status).toBe(413);
    for (let i = 0; i < 3; i++) await handle(req("PUT", { subscription: browser(`https://fcm.googleapis.com/fcm/send/${i}`).json, topics: ["nl-dear-1pm"] }), env(v), store, NOW);
    const full = await handle(req("PUT", { subscription: browser("https://fcm.googleapis.com/fcm/send/9").json, topics: ["nl-dear-1pm"] }), env(v), store, NOW);
    expect(full.status).toBe(503);
  });
});

describe("scheduled run", () => {
  it("announces a newly published result once, to its topic only, without numbers, in batches", async () => {
    const v = await vapid();
    const store = memoryStore();
    const one = browser("https://fcm.googleapis.com/fcm/send/1");
    const two = browser("https://web.push.apple.com/2");
    const eight = browser("https://updates.push.services.mozilla.com/8");
    const goneSub = browser("https://fcm.googleapis.com/fcm/send/gone");
    await store.upsertSubscription({ endpoint: one.json.endpoint, ...one.json.keys }, ["nl-dear-1pm", "nl-dear-8pm"], "");
    await store.upsertSubscription({ endpoint: goneSub.json.endpoint, ...goneSub.json.keys }, ["nl-dear-1pm"], "");
    await store.upsertSubscription({ endpoint: eight.json.endpoint, ...eight.json.keys }, ["nl-dear-8pm"], "");
    await store.upsertSubscription({ endpoint: two.json.endpoint, ...two.json.keys }, ["nl-dear-1pm"], "");

    const today = makeResult({ draw_id: "nl-dear-1pm:2026-12-10", scheduled_at: "2026-12-10T07:30:00Z" });
    const lastNight = makeResult({ draw_id: "nl-dear-8pm:2026-12-09", definition_id: "nl-dear-8pm", scheduled_at: "2026-12-09T14:30:00Z" });
    const pushes: { url: string; body: Uint8Array }[] = [];
    const fake = (async (url: string, init?: RequestInit) => {
      if (url === "https://api.example.test/v1/results/latest") return Response.json({ data: [today, lastNight] });
      pushes.push({ url, body: new Uint8Array(init!.body as ArrayBuffer) });
      return new Response(null, { status: url.endsWith("/gone") ? 410 : 201 });
    }) as unknown as typeof fetch;
    const cfg = { apiBaseUrl: "https://api.example.test", topics: ["nl-dear-1pm", "nl-dear-8pm"], vapid: v, batchSize: 2 };

    const first = await runCron(cfg, { store, fetch: fake, now: NOW });
    expect(first.newJobs).toEqual(["nl-dear-1pm:2026-12-10"]); // last night's result is outside the 6 h window
    // Sent concurrently, so compare as a set.
    expect(pushes.map((p) => p.url).sort()).toEqual([one.json.endpoint, goneSub.json.endpoint].sort());
    expect(first).toMatchObject({ sent: 1, failed: 1, removed: 1 });

    const second = await runCron(cfg, { store, fetch: fake, now: NOW });
    expect(second.newJobs).toEqual([]);
    expect(pushes.map((p) => p.url).slice(2)).toEqual([two.json.endpoint]);
    expect(store.jobs.get("nl-dear-1pm:2026-12-10")!.done).toBe(true);

    await runCron(cfg, { store, fetch: fake, now: NOW });
    expect(pushes).toHaveLength(3); // nothing sent twice; the 8 PM subscriber got nothing

    const toOne = pushes.find((p) => p.url === one.json.endpoint)!;
    const msg = JSON.parse(decrypt(Buffer.from(toOne.body), { version: "aes128gcm", privateKey: one.ecdh, authSecret: one.auth }).toString("utf8"));
    expect(msg).toEqual({
      title: "Nagaland Dear 1 PM result is out",
      body: "Provisional result, still being confirmed. Tap to open the full result sheet.",
      url: "/draws/nl-dear-1pm%3A2026-12-10",
      tag: "nl-dear-1pm:2026-12-10"
    });
    expect(JSON.stringify(msg)).not.toMatch(/22222|9999|3333/);
  });

  it("does nothing without an API host", async () => {
    const v = await vapid();
    let called = 0;
    const fake = (async () => {
      called++;
      return new Response(null);
    }) as unknown as typeof fetch;
    const r = await runCron({ apiBaseUrl: "", topics: ["nl-dear-1pm"], vapid: v, batchSize: 10 }, { store: memoryStore(), fetch: fake, now: NOW });
    expect(r).toEqual({ checked: 0, newJobs: [], sent: 0, failed: 0, removed: 0 });
    expect(called).toBe(0);
  });
});
