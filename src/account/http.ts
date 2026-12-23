import { AccountError } from "./errors";
import type { AdminCase, ProofWanted } from "./proof";
import type { ShopCheck, ShopRequests } from "./shopCheck";
import { type Account, type AdminList, type AdminMe, type Next, type Page, type Saved } from "./client";
import { forget, session, setSession } from "./session";

interface Tokens { access: string; refresh: string; until: number }

/**
 * The real service. Phone codes and passwords go to Supabase Auth; everything
 * else goes to customer-api with this session's token and this phone's device
 * secret. Nothing is written to the console.
 */
export function createHttpAccount({ api, auth, key, fetch: f = (u, i) => globalThis.fetch(u, i) }: { api: string; auth: string; key: string; fetch?: typeof fetch }): Account {
  /** The phone-code session while signing in. Kept in memory only until it is done. */
  let otp: Tokens | null = null;
  /** The email code last sent. */
  let codeId = "";
  let refreshing: Promise<string> | null = null;

  async function send(url: string, headers: Record<string, string>, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
    let res: Response;
    try { res = await f(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), credentials: "omit", signal: AbortSignal.timeout(30_000) }); }
    catch { throw new AccountError("offline"); }
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, data };
  }
  async function supabase(path: string, body: unknown, bad: string): Promise<Record<string, unknown>> {
    const { status, data } = await send(`${auth}/auth/v1/${path}`, { apikey: key }, body);
    if (status >= 200 && status < 300) return data;
    throw new AccountError(status === 429 ? "rate_limited" : status >= 500 ? "service_unavailable" : bad);
  }
  const tokens = (d: Record<string, unknown>): Tokens => {
    if (typeof d.access_token !== "string" || typeof d.refresh_token !== "string") throw new AccountError("service_unavailable");
    return { access: d.access_token, refresh: d.refresh_token, until: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  };
  async function call<T = Record<string, unknown>>(token: string, path: string, body: Record<string, unknown> = {}, device = false): Promise<T> {
    const d = session().device;
    const { status, data } = await send(`${api}${path}`, { authorization: `Bearer ${token}` }, device ? { device_id: d?.id, device_secret: d?.secret, ...body } : body);
    if (status === 200) return data as T;
    throw new AccountError(typeof data.error === "string" ? data.error : "service_unavailable");
  }

  /** A token that still works, renewed when it is about to stop. */
  async function token(): Promise<string> {
    const s = session();
    if (!s.signedIn || !s.access || !s.refresh) throw new AccountError("signed_out");
    if ((s.until ?? 0) > Date.now() + 60_000) return s.access;
    refreshing ??= (async () => {
      try {
        const t = tokens(await supabase("token?grant_type=refresh_token", { refresh_token: s.refresh }, "signed_out"));
        setSession({ ...session(), ...t });
        return t.access;
      } catch (e) {
        if (e instanceof AccountError && e.code === "signed_out") forget();
        throw e;
      } finally { refreshing = null; }
    })();
    return refreshing;
  }
  async function own<T>(path: string, body?: Record<string, unknown>): Promise<T> {
    try { return await call<T>(await token(), path, body, true); }
    catch (e) {
      // This phone or session is no longer accepted: sign in again.
      if (e instanceof AccountError && ["invalid_token", "unauthorised", "unauthorized", "session_refused", "new_device", "assurance_required", "account_unavailable"].includes(e.code)) { forget(); throw new AccountError("signed_out"); }
      throw e;
    }
  }

  /** What this session can already do, and so what is still missing. */
  async function next(t: Tokens, phone: string): Promise<Next> {
    if (!session().device) {
      // A made-up device: the answer says whether there is an account at all.
      const none = { device_id: "00000000-0000-4000-8000-000000000000", device_secret: "0".repeat(64) };
      try { await call(t.access, "/v1/account", none); } catch (e) { return missing(e); }
      return "password";
    }
    try { await call(t.access, "/v1/account", {}, true); }
    catch (e) { return missing(e); }
    setSession({ ...session(), ...t, phone, signedIn: true });
    otp = null;
    return "done";
  }
  function missing(e: unknown): Next {
    const code = e instanceof AccountError ? e.code : "";
    if (code === "not_registered" || code === "registration_pending") return "register";
    if (code === "assurance_required" || code === "new_device") return "password";
    throw e;
  }
  const waiting = () => { if (!otp) throw new AccountError("signed_out"); return otp; };
  const JPEG = "data:image/jpeg;base64,";
  const bare = (picture: string) => picture.startsWith(JPEG) ? picture.slice(JPEG.length) : picture;
  const photoAt = async (path: string, body: Record<string, unknown>) => JPEG + (await own<{ photo: string }>(path, body)).photo;
  /** The session being signed in with a password, while the email is checked for a new phone. */
  let fresh: { t: Tokens; phone: string } | null = null;

  return {
    practice: false,
    async sendCode(phone) { await supabase("otp", { phone, create_user: true, channel: "sms" }, "rate_limited"); },
    async checkCode(phone, code) {
      otp = tokens(await supabase("verify", { type: "sms", phone, token: code }, "wrong_code"));
      fresh = { t: otp, phone };
      const n = await next(otp, phone);
      if (n === "register") await call(otp.access, "/v1/registration/start");
      // A known phone with an account still needs its password in this session.
      return n;
    },
    async password(phone, password) {
      const code = waiting();
      const t = tokens(await supabase("token?grant_type=password", { phone, password }, "wrong_password"));
      await call(t.access, "/v1/assurance/merge", { other_access_token: code.access });
      fresh = { t, phone };
      if (!session().device) return "email";
      try { await call(t.access, "/v1/account", {}, true); }
      catch (e) { if (e instanceof AccountError && e.code === "new_device") return "email"; throw e; }
      setSession({ ...session(), ...t, phone, signedIn: true });
      otp = fresh = null;
      return "done";
    },
    async sendEmail(email, purpose) {
      if (!fresh) throw new AccountError("signed_out");
      const r = await call<{ code_id: string }>(fresh.t.access, purpose === "register" ? "/v1/registration/email/send" : "/v1/assurance/email/send", purpose === "register" ? { email } : { email, purpose: "new_device" });
      codeId = r.code_id;
    },
    async checkEmail(email, code, purpose) {
      if (!fresh) throw new AccountError("signed_out");
      const body = { email, code_id: codeId, code };
      if (purpose === "register") { await call(fresh.t.access, "/v1/registration/email/verify", body); return "password"; }
      await call(fresh.t.access, "/v1/assurance/email/verify", body);
      const d = await call<{ device_id: string; device_secret: string }>(fresh.t.access, "/v1/devices/trust", {});
      setSession({ ...session(), ...fresh.t, phone: fresh.phone, device: { id: d.device_id, secret: d.device_secret }, signedIn: true });
      otp = fresh = null;
      return "done";
    },
    async finish(password) {
      if (!fresh) throw new AccountError("signed_out");
      await call(fresh.t.access, "/v1/registration/password", { password });
      const { phone } = fresh;
      // Supabase ends every session when a password is set, so finish in one signed in with it.
      const t = tokens(await supabase("token?grant_type=password", { phone, password }, "wrong_password"));
      fresh = { t, phone };
      const d = await call<{ device_id: string; device_secret: string }>(t.access, "/v1/registration/complete", {});
      setSession({ ...session(), ...t, phone, device: { id: d.device_id, secret: d.device_secret }, signedIn: true });
      otp = fresh = null;
    },
    async signOut() {
      const s = session();
      if (s.access) await f(`${auth}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${s.access}` }, signal: AbortSignal.timeout(8000) }).catch(() => undefined);
      forget();
    },
    pull: (since) => own<Page>("/v1/ledger/pull", { since }),
    push: (changes, firstDone) => own<Saved>("/v1/ledger/push", { changes, first_backup_done: firstDone }),
    async ask(id, changes, edits, why) { await own("/v1/ledger/ask", { client_id: id, changes, edits, ...(why ? { why } : {}) }); },
    async takeBack(id) { await own("/v1/ledger/take-back", { client_id: id }); },
    me: () => own<AdminMe>("/v1/admin/me"),
    requests: () => own<AdminList>("/v1/admin/ledger/requests"),
    async decide(r, approve, reason, checks) { return (await own<{ result: "approved" | "declined" | "moved_on" }>("/v1/admin/ledger/decide", { request_id: r.id, sha256: r.sha256, approve, ...(reason ? { reason } : {}), ...(checks ? { checks } : {}) })).result; },
    proof: {
      open: (id) => own<AdminCase>("/v1/admin/ledger/case", { request_id: id }),
      async ask(id, item) { await own("/v1/admin/ledger/ask-proof", { request_id: id, item }); },
      picture: (id) => photoAt("/v1/admin/ledger/proof", { proof_id: id }),
      async wanted() { return (await own<{ wanted: ProofWanted[] }>("/v1/ledger/proofs")).wanted; },
      async send(id, picture) { await own("/v1/ledger/proof", { proof_id: id, photo: bare(picture) }); }
    },
    shop: {
      mine: () => own<ShopCheck>("/v1/shop/check"),
      save: (d) => own<ShopCheck>("/v1/shop/check/save", { ...d }),
      photo: (kind, picture, at) => own<ShopCheck>("/v1/shop/check/photo", { kind, photo: bare(picture), ...(at ?? {}) }),
      send: () => own<ShopCheck>("/v1/shop/check/send"),
      takeBack: () => own<ShopCheck>("/v1/shop/check/take-back"),
      requests: () => own<ShopRequests>("/v1/admin/shops/requests"),
      picture: (id) => photoAt("/v1/admin/shops/photo", { photo_id: id }),
      async decide(r, answer, reason) { await own("/v1/admin/shops/decide", { request_id: r.id, sha256: r.sha256, answer, ...(reason ? { reason } : {}) }); }
    }
  };
}
