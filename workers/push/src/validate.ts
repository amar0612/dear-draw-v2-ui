import { fromB64u } from "./b64";
import type { PushTarget } from "./webpush";

/**
 * Push services the worker will send to. Anything else is refused, so the
 * worker cannot be used to POST to arbitrary hosts.
 */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9.-]+\.push\.apple\.com$/];

export function isPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 1024) return false;
  let u: URL;
  try {
    u = new URL(endpoint);
  } catch {
    return false;
  }
  return u.protocol === "https:" && u.port === "" && !u.username && !u.password && PUSH_HOSTS.some((re) => re.test(u.hostname));
}

function keyOfLength(v: unknown, length: number, first?: number): v is string {
  if (typeof v !== "string" || v.length > 200) return false;
  try {
    const b = fromB64u(v);
    return b.length === length && (first === undefined || b[0] === first);
  } catch {
    return false;
  }
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/** Body of PUT /subscriptions: { subscription: PushSubscriptionJSON, topics: string[] }. */
export function parseSubscribe(body: unknown, allowedTopics: string[]): Parsed<{ target: PushTarget; topics: string[] }> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "body must be an object" };
  const { subscription, topics } = body as { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }; topics?: unknown };
  if (!subscription || !isPushEndpoint(subscription.endpoint)) return { ok: false, error: "unsupported push endpoint" };
  const p256dh = subscription.keys?.p256dh;
  const auth = subscription.keys?.auth;
  if (!keyOfLength(p256dh, 65, 4)) return { ok: false, error: "invalid p256dh" };
  if (!keyOfLength(auth, 16)) return { ok: false, error: "invalid auth" };
  if (!Array.isArray(topics) || topics.length === 0 || topics.length > allowedTopics.length) return { ok: false, error: "topics required" };
  if (!topics.every((t): t is string => typeof t === "string" && allowedTopics.includes(t))) return { ok: false, error: "unknown topic" };
  return {
    ok: true,
    value: { target: { endpoint: subscription.endpoint, p256dh, auth }, topics: [...new Set(topics)] }
  };
}

export function parseUnsubscribe(body: unknown): Parsed<string> {
  const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
  return isPushEndpoint(endpoint) ? { ok: true, value: endpoint } : { ok: false, error: "unsupported push endpoint" };
}
