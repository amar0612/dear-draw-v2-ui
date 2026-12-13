// @vitest-environment node
import { createECDH } from "node:crypto";
import { decrypt } from "http_ece";
import { describe, expect, it } from "vitest";
import { fromB64u, toB64u } from "../src/b64";
import { encryptPayload, sendPush, vapidToken, type Vapid } from "../src/webpush";

/** A browser-side subscription key pair, as PushManager would create it. */
function receiver() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = new Uint8Array(16).map((_, i) => i * 7 + 3);
  return { ecdh, p256dh: toB64u(ecdh.getPublicKey()), auth: toB64u(auth) };
}

async function vapidKeys(): Promise<Vapid & { verifyKey: CryptoKey }> {
  const kp = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  return { publicKey: toB64u(raw), privateKey: jwk.d!, subject: "mailto:test@example.invalid", verifyKey: kp.publicKey };
}

describe("web push encryption (RFC 8291)", () => {
  it("produces aes128gcm that an independent implementation decrypts", async () => {
    const r = receiver();
    const message = JSON.stringify({ title: "Nagaland Dear 1 PM result is out", url: "/draws/x" });
    const body = await encryptPayload(new TextEncoder().encode(message), r);
    // Header: salt(16) | rs(4) = 4096 | idlen(1) = 65 | sender public key(65)
    expect(new DataView(body.buffer).getUint32(16)).toBe(4096);
    expect(body[20]).toBe(65);
    expect(body[21]).toBe(4);
    const plain = decrypt(Buffer.from(body), { version: "aes128gcm", privateKey: r.ecdh, authSecret: r.auth });
    expect(plain.toString("utf8")).toBe(message);
  });

  it("uses a fresh salt and sender key for every message", async () => {
    const r = receiver();
    const a = await encryptPayload(new TextEncoder().encode("same"), r);
    const b = await encryptPayload(new TextEncoder().encode("same"), r);
    expect(toB64u(a.slice(0, 16))).not.toBe(toB64u(b.slice(0, 16)));
    expect(toB64u(a.slice(21, 86))).not.toBe(toB64u(b.slice(21, 86)));
  });

  it("rejects malformed subscription keys", async () => {
    await expect(encryptPayload(new Uint8Array(1), { p256dh: toB64u(new Uint8Array(10)), auth: toB64u(new Uint8Array(16)) })).rejects.toThrow(/p256dh/);
  });
});

describe("VAPID (RFC 8292)", () => {
  it("signs an ES256 JWT for the push service origin", async () => {
    const v = await vapidKeys();
    const token = await vapidToken("https://fcm.googleapis.com/fcm/send/abc", v, 1_800_000_000);
    const [h, c, s] = token.split(".") as [string, string, string];
    expect(JSON.parse(new TextDecoder().decode(fromB64u(h)))).toEqual({ typ: "JWT", alg: "ES256" });
    expect(JSON.parse(new TextDecoder().decode(fromB64u(c)))).toEqual({ aud: "https://fcm.googleapis.com", exp: 1_800_000_000 + 43200, sub: v.subject });
    const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, v.verifyKey, fromB64u(s) as unknown as BufferSource, new TextEncoder().encode(`${h}.${c}`));
    expect(ok).toBe(true);
  });

  it("sends with the headers push services require and reports gone subscriptions", async () => {
    const v = await vapidKeys();
    const r = receiver();
    const calls: { url: string; init: RequestInit }[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status: calls.length === 1 ? 201 : 410 });
    }) as unknown as typeof fetch;
    const tokens = new Map<string, string>();
    const target = { endpoint: "https://updates.push.services.mozilla.com/wpush/v2/x", ...r };
    const ok = await sendPush(target, "{}", v, { fetch: fake, now: new Date(), tokens });
    const gone = await sendPush(target, "{}", v, { fetch: fake, now: new Date(), tokens });
    expect(ok).toMatchObject({ status: 201, gone: false });
    expect(gone).toMatchObject({ status: 410, gone: true });
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toMatch(new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${v.publicKey}$`));
    expect(headers["Content-Encoding"]).toBe("aes128gcm");
    expect(headers.TTL).toBe("21600");
    expect(tokens.size).toBe(1); // signed once per push service
  });
});
