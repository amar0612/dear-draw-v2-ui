// Customer authentication. Supabase Auth when configured (docs/ARCHITECTURE.md, M3);
// otherwise a local demo that never sends anything anywhere.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface AuthUser { id: string; email: string; name: string | null }

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: true; user: null; notice: string }
  | { ok: false; error: string };

export interface AuthClient {
  readonly demo: boolean;
  current(): Promise<AuthUser | null>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(name: string, email: string, password: string): Promise<AuthResult>;
  resetPassword(email: string): Promise<AuthResult>;
  signInWithGoogle(): Promise<AuthResult>;
  signOut(): Promise<void>;
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Email or password is wrong.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first — check your inbox.";
  if (/already registered/i.test(message)) return "That email already has an account. Sign in instead.";
  if (/rate limit/i.test(message)) return "Too many attempts. Wait a minute and try again.";
  return message;
}

function supabaseAuth(sb: SupabaseClient): AuthClient {
  const toUser = (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }): AuthUser => ({
    id: u.id,
    email: u.email ?? "",
    name: (u.user_metadata?.display_name as string | undefined) ?? (u.user_metadata?.full_name as string | undefined) ?? null,
  });
  return {
    demo: false,
    async current() {
      const { data } = await sb.auth.getSession();
      return data.session ? toUser(data.session.user) : null;
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      return error ? { ok: false, error: friendly(error.message) } : { ok: true, user: toUser(data.user) };
    },
    async signUp(name, email, password) {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: name.trim() }, emailRedirectTo: window.location.origin },
      });
      if (error) return { ok: false, error: friendly(error.message) };
      if (data.session && data.user) return { ok: true, user: toUser(data.user) };
      return { ok: true, user: null, notice: `We sent a confirmation link to ${email.trim()}.` };
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      // Same answer whether or not the address has an account.
      return error ? { ok: false, error: friendly(error.message) }
        : { ok: true, user: null, notice: "If that address has an account, a reset link is on its way." };
    },
    async signInWithGoogle() {
      const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
      return error ? { ok: false, error: friendly(error.message) } : { ok: true, user: null, notice: "Redirecting to Google…" };
    },
    async signOut() { await sb.auth.signOut(); },
  };
}

function demoAuth(): AuthClient {
  const KEY = "dd2.demo.user";
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  // Storage can be unavailable (private mode, sandboxed frames): the demo still works without it.
  const store = {
    get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } },
    set: (v: string) => { try { sessionStorage.setItem(KEY, v); } catch { /* ignore */ } },
    clear: () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } },
  };
  const save = (u: AuthUser) => { store.set(JSON.stringify(u)); return u; };
  return {
    demo: true,
    async current() {
      const raw = store.get();
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    },
    async signIn(email) {
      await wait(1400);
      return { ok: true, user: save({ id: "demo", email: email.trim(), name: null }) };
    },
    async signUp(name, email) {
      await wait(1600);
      return { ok: true, user: save({ id: "demo", email: email.trim(), name: name.trim() }) };
    },
    async resetPassword() {
      await wait(1100);
      return { ok: true, user: null, notice: "If that address has an account, a reset link is on its way." };
    },
    async signInWithGoogle() {
      await wait(900);
      return { ok: true, user: save({ id: "demo", email: "you@gmail.com", name: "Google user" }) };
    },
    async signOut() { store.clear(); },
  };
}

export const auth: AuthClient = url && anonKey
  ? supabaseAuth(createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true } }))
  : demoAuth();
