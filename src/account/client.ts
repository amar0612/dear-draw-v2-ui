/**
 * The seller's and admin's own account: sign-in, the online copy of the ledger
 * and the admin's answers. `createAccount` picks the real service only when all
 * three addresses are set; in the demo it is a practice copy in this browser.
 */
import { AccountError } from "./errors";
import { createHttpAccount } from "./http";
import { createPracticeAccount } from "./practice";
import type { ProofDesk } from "./proof";
import type { ShopDesk } from "./shopCheck";

export { AccountError };

export type Kind = "shop" | "batch" | "bundle" | "credit" | "edit";
export type Body = Record<string, unknown>;
export interface Change { kind: Kind; id: string; v: number; body: Body | null }
export interface ServerRequest { client_id: string; what: "ledger" | "shop_name"; status: "waiting" | "approved" | "declined"; reason: string | null; why: string | null; created_at: string; decided_at: string | null; edits: Body[]; changes: { kind: Kind; id: string }[] }
export interface Page { exists: boolean; rev: number; more: boolean; records: Change[]; requests: ServerRequest[]; backed_up_at: string | null }
export interface Saved { rev: number; backed_up_at: string; results: { kind: Kind; id: string; result: "saved" | "locked" | "conflict" | "invalid"; v: number | null }[] }
export interface Diff { kind: Kind; id: string; was: Body | null; became: Body | null; about: Body }
export interface AdminRequest { id: string; what: "ledger" | "shop_name"; created_at: string; why: string | null; sha256: string; shop: string; own: boolean; name_taken: boolean; changes: Diff[] }
export interface AdminAnswer { id: string; what: string; status: string; reason: string | null; decided_at: string; shop: string }
export interface AdminList { waiting: AdminRequest[]; answered: AdminAnswer[]; waiting_total: number }
export interface AdminMe { roles: string[]; ready: boolean; can_answer: boolean; /** May answer shop checks. */ can_check?: boolean }

/** What the sign-in still needs. */
export type Next = "done" | "register" | "password" | "email";

export interface Account {
  practice: boolean;
  /** A 6-digit code by SMS. */
  sendCode(phone: string): Promise<void>;
  checkCode(phone: string, code: string): Promise<Next>;
  /** The password of an account that exists. */
  password(phone: string, password: string): Promise<Next>;
  /** A code by email: for a new account, or to trust a new phone. */
  sendEmail(email: string, purpose: "register" | "new_phone"): Promise<void>;
  checkEmail(email: string, code: string, purpose: "register" | "new_phone"): Promise<Next>;
  /** Sets the password of a new account and finishes it. */
  finish(password: string): Promise<void>;
  signOut(): Promise<void>;
  pull(since: number): Promise<Page>;
  push(changes: Change[], firstDone: boolean): Promise<Saved>;
  ask(id: string, changes: Change[], edits: Body[], why?: string): Promise<void>;
  takeBack(id: string): Promise<void>;
  me(): Promise<AdminMe>;
  requests(): Promise<AdminList>;
  decide(r: AdminRequest, approve: boolean, reason?: string, checks?: Record<string, boolean>): Promise<"approved" | "declined" | "moved_on">;
  /** The shop check, for the seller and the admin. */
  shop: ShopDesk;
  /** Proof behind a request, for the admin and the seller. */
  proof: ProofDesk;
}

const SAY: Record<string, string> = {
  offline: "No internet right now. Try again in a moment.",
  wrong_code: "That code isn't right. Check it and try again.", expired: "That code has expired. Ask for a new one.", used: "That code was already used. Ask for a new one.", superseded: "Use the newest code we sent.",
  wrong_password: "That password isn't right.", rate_limited: "Too many tries. Wait a minute, then try again.", too_many_codes: "Too many codes today. Try again later.", too_many_attempts: "Too many tries. Ask for a new code.", resend_too_soon: "Wait a minute before asking for another code.",
  invalid_email: "Check the email address.", address_mismatch: "Use the email address of this account.", email_in_use: "Another account uses this email address.", already_registered: "This number or email already has an account.",
  password_too_short: "Use at least 10 letters or numbers.", password_too_long: "That password is too long.", password_leaked: "That password is on a public list of stolen ones. Choose another.", password_rejected: "Choose a different password.", password_invalid: "Choose a different password.",
  account_locked: "This account is locked for safety. Contact us to open it.", signed_out: "Please sign in again.", step_up_required: "Please sign in again to do admin work.",
  not_an_admin: "This account isn't an admin.", own_shop: "Another admin must answer for your own shop.", already_answered: "Another admin has already answered this.", request_changed: "This request has changed. Look at it again.", check_already_sent: "This is already with the admin.", check_not_started: "Fill in your shop's details first.", already_checked: "This shop is already checked.", shop_suspended: "This shop is suspended. Please contact us.",
  photo_not_readable: "That photo didn't work. Take it again.", too_large: "That photo is too big. Take it again.", too_many_photos: "Too many photos today. Try again tomorrow.", photos_needed: "Both photos are needed.", photo_not_needed: "This photo isn't needed any more.", too_much_proof: "Enough photos were asked for. Answer with what you have.", checks_needed: "Finish every check and open every photo first.", request_not_found: "This request is no longer here.", photo_not_found: "This photo can't be opened any more. Look for new requests.",
  bad_request: "Some details don't look right. Check them and try again.", email_unavailable: "We can't send emails right now. Try again later."
};
export const say = (e: unknown) => SAY[e instanceof AccountError ? e.code : ""] ?? "That didn't work. Try again in a moment.";

interface Env { VITE_DATA_MODE?: string; VITE_CUSTOMER_API_URL?: string; VITE_SUPABASE_URL?: string; VITE_SUPABASE_PUBLISHABLE_KEY?: string }
const HTTPS = /^https:\/\/[a-z0-9.-]+(:\d+)?$/;

/** Null when the app runs on real data and the account service has no approved address: nothing is offered. */
export function createAccount(env: Env): Account | null {
  const [api, auth, key] = [env.VITE_CUSTOMER_API_URL?.trim() ?? "", env.VITE_SUPABASE_URL?.trim() ?? "", env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ""];
  if (HTTPS.test(api) && HTTPS.test(auth) && key) return createHttpAccount({ api, auth, key });
  return env.VITE_DATA_MODE === "api" ? null : createPracticeAccount();
}

let shared: Account | null | undefined;
export const account = (): Account | null => (shared === undefined ? (shared = createAccount(import.meta.env as Env)) : shared);
/** Tests only. */
export const setAccount = (a: Account | null | undefined) => void (shared = a);
