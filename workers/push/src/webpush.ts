import { concat, fromB64u, toB64u, utf8 } from "./b64";

/**
 * Web Push with WebCrypto only: payload encryption (RFC 8291, aes128gcm,
 * RFC 8188) and VAPID authentication (RFC 8292). No dependencies, so it runs
 * unchanged in Cloudflare Workers and in Node for tests.
 */

export interface PushTarget {
  endpoint: string;
  /** Subscription keys.p256dh: base64url, 65-byte uncompressed P-256 point. */
  p256dh: string;
  /** Subscription keys.auth: base64url, 16 bytes. */
  auth: string;
}

export interface Vapid {
  /** base64url, 65-byte uncompressed P-256 public key. */
  publicKey: string;
  /** base64url, 32-byte private scalar (JWK "d"). Kept as a Worker secret. */
  privateKey: string;
  /** mailto: or https: contact for push services. */
  subject: string;
}

const RECORD_SIZE = 4096;
// Uint8Array<ArrayBufferLike> is not assignable to BufferSource in newer DOM typings.
const bs = (u: Uint8Array) => u as unknown as BufferSource;

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", bs(ikm), "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: bs(salt), info: bs(info) }, key, length * 8));
}

export interface EncryptOptions {
  /** For tests only: fixed salt and sender key pair. */
  salt?: Uint8Array;
  senderKeys?: CryptoKeyPair;
}

/** Encrypts one message as a single aes128gcm record (RFC 8291 §3.4). */
export async function encryptPayload(plaintext: Uint8Array, target: Pick<PushTarget, "p256dh" | "auth">, opts: EncryptOptions = {}): Promise<Uint8Array> {
  const uaPublic = fromB64u(target.p256dh);
  const authSecret = fromB64u(target.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error("bad p256dh");
  if (authSecret.length !== 16) throw new Error("bad auth secret");
  if (plaintext.length > RECORD_SIZE - 17 - 86) throw new Error("payload too large");

  const sender = opts.senderKeys ?? ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", sender.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", bs(uaPublic), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, sender.privateKey, 256));

  const ikm = await hkdf(authSecret, ecdhSecret, concat(utf8("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"), 12);

  const key = await crypto.subtle.importKey("raw", bs(cek), "AES-GCM", false, ["encrypt"]);
  const padded = concat(plaintext, new Uint8Array([2])); // 0x02: last (and only) record, no padding
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: bs(nonce) }, key, bs(padded)));

  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

async function importVapidKey(v: Vapid): Promise<CryptoKey> {
  const pub = fromB64u(v.publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error("bad VAPID public key");
  const jwk: JsonWebKey = { kty: "EC", crv: "P-256", d: v.privateKey, x: toB64u(pub.slice(1, 33)), y: toB64u(pub.slice(33, 65)), ext: false };
  return crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

/** VAPID JWT for one push service origin (RFC 8292 §2). */
export async function vapidToken(endpoint: string, v: Vapid, nowSeconds: number, ttlSeconds = 12 * 3600): Promise<string> {
  const header = toB64u(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = toB64u(utf8(JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + ttlSeconds, sub: v.subject })));
  const key = await importVapidKey(v);
  // WebCrypto ECDSA returns r||s (IEEE P1363), which is the JWS ES256 format.
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, bs(utf8(`${header}.${claims}`)));
  return `${header}.${claims}.${toB64u(sig)}`;
}

export interface SendResult {
  endpoint: string;
  status: number;
  /** The subscription no longer exists and should be deleted. */
  gone: boolean;
}

/**
 * Sends one notification. `tokens` caches VAPID tokens per push service
 * origin within one run, so a batch signs once per service, not per message.
 */
export async function sendPush(
  target: PushTarget,
  payload: string,
  v: Vapid,
  opts: { fetch: typeof fetch; now: Date; ttlSeconds?: number; tokens?: Map<string, string> }
): Promise<SendResult> {
  const origin = new URL(target.endpoint).origin;
  let token = opts.tokens?.get(origin);
  if (!token) {
    token = await vapidToken(target.endpoint, v, Math.floor(opts.now.getTime() / 1000));
    opts.tokens?.set(origin, token);
  }
  const body = await encryptPayload(utf8(payload), target);
  const res = await opts.fetch(target.endpoint, {
    method: "POST",
    headers: {
      Authorization: `vapid t=${token}, k=${v.publicKey}`,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(opts.ttlSeconds ?? 6 * 3600),
      Urgency: "high"
    },
    body: bs(body)
  });
  return { endpoint: target.endpoint, status: res.status, gone: res.status === 404 || res.status === 410 };
}
