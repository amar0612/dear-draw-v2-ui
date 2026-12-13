import { runCron } from "./notify";
import { d1Store, type D1Like, type Store } from "./store";
import { parseSubscribe, parseUnsubscribe } from "./validate";
import type { Vapid } from "./webpush";

export interface Env {
  DB: D1Like;
  /** Public Dear Draw API, e.g. https://api.example.com. Empty: nothing is announced. */
  API_BASE_URL: string;
  /** Comma-separated frontend origins allowed to subscribe. */
  ALLOWED_ORIGINS: string;
  /** Comma-separated draw definition ids people can subscribe to. */
  TOPICS: string;
  VAPID_PUBLIC_KEY: string;
  /** Secret: set with `wrangler secret put VAPID_PRIVATE_KEY`. */
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  BATCH_SIZE?: string;
  MAX_SUBSCRIPTIONS?: string;
}

const list = (s: string | undefined) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const MAX_BODY = 4096;

function cors(origin: string | null, env: Env): Record<string, string> | null {
  if (!origin || !list(env.ALLOWED_ORIGINS).includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
}

function vapidOf(env: Env): Vapid {
  return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT };
}

async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (text.length > MAX_BODY) throw new RangeError("too large");
  return JSON.parse(text);
}

export async function handle(req: Request, env: Env, store: Store, now: Date): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get("Origin");
  const c = cors(origin, env);
  // Browsers send Origin on cross-site requests; refuse ones from other sites.
  if (origin && !c) return json(403, { error: "origin not allowed" });
  const h = c ?? {};

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });

  if (url.pathname === "/health" && req.method === "GET") {
    return json(200, { ok: true, vapid_public_key: env.VAPID_PUBLIC_KEY, topics: list(env.TOPICS) }, h);
  }

  if (url.pathname === "/subscriptions") {
    let body: unknown;
    try {
      body = await readJson(req);
    } catch (e) {
      return json(e instanceof RangeError ? 413 : 400, { error: "invalid body" }, h);
    }
    if (req.method === "PUT") {
      const p = parseSubscribe(body, list(env.TOPICS));
      if (!p.ok) return json(400, { error: p.error }, h);
      const max = Number(env.MAX_SUBSCRIPTIONS ?? 5000);
      if ((await store.countSubscriptions()) >= max) return json(503, { error: "alerts are full" }, h);
      await store.upsertSubscription(p.value.target, p.value.topics, now.toISOString());
      return json(200, { topics: p.value.topics }, h);
    }
    if (req.method === "DELETE") {
      const p = parseUnsubscribe(body);
      if (!p.ok) return json(400, { error: p.error }, h);
      await store.deleteSubscription(p.value);
      return new Response(null, { status: 204, headers: h });
    }
    return json(405, { error: "method not allowed" }, h);
  }
  return json(404, { error: "not found" }, h);
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env, d1Store(env.DB), new Date());
  },
  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
    const batch = Math.min(45, Math.max(1, Number(env.BATCH_SIZE ?? 40)));
    ctx.waitUntil(
      runCron(
        { apiBaseUrl: env.API_BASE_URL, topics: list(env.TOPICS), vapid: vapidOf(env), batchSize: batch },
        { store: d1Store(env.DB), fetch: (input, init) => fetch(input, init), now: new Date() }
      ).then((r) => console.log(JSON.stringify(r)))
    );
  }
};
