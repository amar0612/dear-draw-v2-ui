import { useSyncExternalStore } from "react";
import { answerChange, reopenChange } from "../../seller/edits";
import type { ChangeRequest } from "../../seller/store";
import { answerNameRequest, reopenName } from "../desk/shopName";
import { WHY, type CheckAnswer } from "../../account/shopCheck";
import { answerCheck, reopenCheck } from "../check/practice";
import type { Pt } from "../geo";
import { CHECKS, sampleReply } from "./proof";
import type { SellerProfile } from "../store";
import { TOWNS } from "../world";

/**
 * The practice admin office: three admins with their own departments, and the
 * super admin above them. It runs in this browser only. The real rules are on
 * the server (docs/specs/admin-permission-matrix-R4.md in the backend).
 */
export const DEPTS = {
  names: { title: "Shop names", text: "A shop wants a new name." },
  verify: { title: "New shops", text: "Check a shop is real before it gets its badge." },
  ledger: { title: "Locked ledgers", text: "A seller asks to change a day that is locked." },
  money: { title: "Payments", text: "A seller paid twice, or paid and got nothing." },
  results: { title: "Results", text: "A published result has a mistake." },
  help: { title: "Customer help", text: "Lost numbers, blocked accounts and complaints." }
} as const;
export type Dept = keyof typeof DEPTS;
export const DEPT_IDS = Object.keys(DEPTS) as Dept[];
/** One admin checks these, and the super admin has the last word. */
export const TWO_PEOPLE: readonly Dept[] = ["results", "money"];
export const ADMINS = ["a1", "a2", "a3"] as const;
export type AdminId = (typeof ADMINS)[number];
export type Desk = "super" | AdminId;
export const deskName = (d: Desk) => (d === "super" ? "Super admin" : `Admin ${d.slice(1)}`);

export interface Case {
  id: string; dept: Dept; shop: string; title: string; at: number;
  lines: { field: string; from: string; to: string }[];
  why?: string; loc?: Pt | null; sample?: true;
  /** An admin has said yes; the super admin has not yet answered. */
  checked?: { by: Desk; at: number };
}
export type Act = "approved" | "declined" | "checked" | "removed" | "undone" | "team" | "asked" | "more";
export interface Entry { id: string; at: number; by: Desk; act: Act; title: string; shop: string; reason?: string; /** What was looked at first. */ proof?: string; /** What was answered, so it can be undone. */ item?: Case; undone?: true }
/** What has been done on one request before it is answered. */
export interface Work {
  /** The request it belongs to: one sent again starts afresh. */
  at: number;
  marks: Record<number, { yes: boolean; by: Desk }>;
  opened: string[];
  tool?: true;
  asked?: { what: string; by: Desk; at: number };
  reply?: { what: string; src: string; at: number };
}
export interface Office { work: Record<string, Work>; who: Desk | null; holds: Record<Dept, AdminId>; off: AdminId[]; samples: Case[] | null; log: Entry[] }

export const HOLDS: Record<Dept, AdminId> = { names: "a1", verify: "a1", ledger: "a2", money: "a2", results: "a3", help: "a3" };
const START: Office = { who: null, holds: HOLDS, off: [], samples: null, log: [], work: {} };
const STORE = "dd.office";
const WHO = "dd.practice.office.who";
const listeners = new Set<() => void>();
let state: Office | null = null;

function read(): Office {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Office> | null;
    const who = sessionStorage.getItem(WHO) as Desk | null;
    const holds = Object.fromEntries(DEPT_IDS.map((d) => [d, ADMINS.find((a) => a === raw?.holds?.[d]) ?? HOLDS[d]])) as Record<Dept, AdminId>;
    return {
      who: who === "super" || ADMINS.some((a) => a === who) ? who : null, holds,
      off: ADMINS.filter((a) => raw?.off?.includes(a)), samples: Array.isArray(raw?.samples) ? raw.samples : null, log: Array.isArray(raw?.log) ? raw.log : [], work: raw?.work && typeof raw.work === "object" ? raw.work : {}
    };
  } catch { return START; }
}
export const office = (): Office => (state ??= read());
function set(patch: Partial<Office>) {
  state = { ...office(), ...patch };
  const { who, ...kept } = state;
  try {
    localStorage.setItem(STORE, JSON.stringify(kept));
    if (who) sessionStorage.setItem(WHO, who); else sessionStorage.removeItem(WHO);
  } catch { /* kept for this visit only */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useOffice = () => useSyncExternalStore(subscribe, office, office);
/** Tests only. */
export const resetOffice = () => { state = null; };

let n = 0;
const note = (e: Omit<Entry, "id" | "at" | "by">): Entry => ({ ...e, id: `${Date.now().toString(36)}${(n++).toString(36)}`, at: Date.now(), by: office().who ?? "super" });
const logged = (e: Entry) => [e, ...office().log].slice(0, 200);

export function enter(who: Desk): string | null {
  if (who !== "super" && office().off.includes(who)) return "The super admin has paused this login.";
  set({ who, samples: office().samples ?? samples(Date.now()) });
  return null;
}
export const leave = () => set({ who: null });

const hour = 3600_000;
const samples = (now: number): Case[] => [
  { id: "s1", dept: "names", shop: "Joy Lottery", title: "New shop name", at: now - 26 * 60_000, lines: [{ field: "Shop name", from: "Joy Lottery", to: "Joy Guru Lottery Centre" }], loc: TOWNS[1]?.loc ?? null, sample: true },
  { id: "s2", dept: "names", shop: "New Star", title: "New shop name", at: now - 27 * hour, lines: [{ field: "Shop name", from: "New Star", to: "Official Dear Lottery 9800000000" }], loc: TOWNS[2]?.loc ?? null, sample: true },
  { id: "s3", dept: "verify", shop: "Maa Tara Tickets", title: "Give this shop its badge", at: now - 3 * hour, lines: [{ field: "Shop photo", from: "None", to: "Sent" }, { field: "Badge", from: "Not checked", to: "Checked shop" }], sample: true },
  { id: "s4", dept: "money", shop: "Das Lottery", title: "Paid twice for one theme", at: now - 5 * hour, lines: [{ field: "Payments counted", from: "2", to: "1" }], why: "The money left my account two times.", sample: true },
  { id: "s5", dept: "results", shop: "Dear 6 PM, sample draw", title: "One number typed wrong", at: now - 2 * hour, lines: [{ field: "4th prize, sample", from: "1234", to: "1243" }], why: "It does not match the printed sheet.", sample: true },
  { id: "s6", dept: "help", shop: "A customer", title: "Cannot sign in on a new phone", at: now - 50 * 60_000, lines: [{ field: "Account", from: "Blocked", to: "Open" }], sample: true }
];

const NAME = "own-name";
export const OWN_CHECK = "own-check";
/** Everything waiting: what this phone's own shop asked for, then the samples. */
export function casesOf(o: Office, seller: SellerProfile, requests: ChangeRequest[]): Case[] {
  const shop = seller.name || "Your shop";
  const ask = seller.nameRequest;
  const check = seller.check;
  return [
    ...(check?.stage === "waiting" ? [{ id: OWN_CHECK, dept: "verify" as const, shop: check.details?.name ?? shop, title: "Check this new shop", at: check.at, lines: [] }] : []),
    ...(ask?.status === "waiting" ? [{ id: NAME, dept: "names" as const, shop, title: "New shop name", at: ask.at, loc: seller.loc, lines: [{ field: "Shop name", from: seller.name, to: ask.name }] }] : []),
    ...requests.filter((r) => r.status === "waiting").map((r) => {
      const label = r.edits[0]?.label ?? "";
      return { id: r.id, dept: "ledger" as const, shop, title: r.edits.every((e) => e.label === label) ? label : `${r.edits.length} changes`, at: Date.parse(r.at), lines: r.edits.map(({ field, from, to }) => ({ field, from, to })), ...(r.why ? { why: r.why } : {}) };
    }),
    ...(o.samples ?? [])
  ];
}
/** The super admin sees everything; an admin sees their own departments, without what is already with the super admin. */
export const seenBy = (o: Office, all: Case[]) => (o.who === "super" ? all : all.filter((c) => o.holds[c.dept] === o.who && !c.checked));

function carry(c: Case, yes: boolean, reason?: string, how: CheckAnswer = yes ? "approve" : "decline") {
  if (c.sample) set({ samples: (office().samples ?? []).filter((s) => s.id !== c.id) });
  else if (c.dept === "verify") answerCheck(how, reason);
  else if (c.dept === "names") answerNameRequest(yes, reason);
  else answerChange(c.id, yes, reason);
}
const allowed = (c: Case) => { const o = office(); return o.who === "super" || (!!o.who && !o.off.includes(o.who) && o.holds[c.dept] === o.who); };

/* ---------------- Checking a request ---------------- */

export const workOf = (o: Office, c: Pick<Case, "id" | "at">): Work => { const w = o.work[c.id]; return w?.at === c.at ? w : { at: c.at, marks: {}, opened: [] }; };
/** Only the newest are kept, because a photo sent as proof takes room. */
const working = (c: Case, patch: Partial<Work>) => {
  const rest = Object.entries(office().work).filter(([id]) => id !== c.id);
  set({ work: Object.fromEntries([...rest, [c.id, { ...workOf(office(), c), ...patch }] as const].slice(-20)) });
};
export const allChecked = (o: Office, c: Case) => CHECKS[c.dept].every((_, i) => workOf(o, c).marks[i]?.yes);
export function mark(c: Case, i: number, yes: boolean) {
  const { who } = office();
  if (who && allowed(c)) working(c, { marks: { ...workOf(office(), c).marks, [i]: { yes, by: who } } });
}
export function look(c: Case, paper: string) {
  const { opened } = workOf(office(), c);
  if (allowed(c) && !opened.includes(paper)) working(c, { opened: [...opened, paper] });
}
export const ranTool = (c: Case) => { if (allowed(c)) working(c, { tool: true }); };
/** Asks the seller for a photo of something. The request waits until it comes. */
export function askProof(c: Case, what: string) {
  const { who } = office();
  if (!who || !allowed(c)) return;
  const w = { ...workOf(office(), c) };
  delete w.reply;
  set({ work: { ...office().work, [c.id]: { ...w, asked: { what, by: who, at: Date.now() } } }, log: logged(note({ act: "more", title: c.title, shop: c.shop, reason: what })) });
}
export const REPLY_MS = 4000;
/** The seller's photo, or a made-up one from a sample shop. */
export function sendProof(c: Case, src?: string) {
  const { asked } = workOf(office(), c);
  if (asked) working(c, { reply: { what: asked.what, src: src ?? sampleReply(asked.what), at: Date.now() } });
}
const proofText = (c: Case) => {
  const w = workOf(office(), c);
  const all = CHECKS[c.dept].length, yes = Object.values(w.marks).filter((m) => m.yes).length, papers = w.opened.length;
  return `${yes} of ${all} checks passed, ${papers} ${papers === 1 ? "photo" : "photos"} opened`;
};

export function answer(c: Case, yes: boolean, reason?: string, fix = false) {
  const o = office();
  if (!allowed(c)) return;
  // An admin's yes needs every check. The super admin has the last word, and the logbook says what was checked.
  if (yes && o.who !== "super" && !allChecked(o, c)) return;
  const proof = proofText(c);
  const why = reason ? { reason: WHY[reason]?.admin ?? reason } : {};
  if (yes && o.who && o.who !== "super" && TWO_PEOPLE.includes(c.dept)) {
    const checked = { by: o.who, at: Date.now() };
    set({ samples: (o.samples ?? []).map((s) => (s.id === c.id ? { ...s, checked } : s)), log: logged(note({ act: "checked", title: c.title, shop: c.shop, proof })) });
    return;
  }
  carry(c, yes, reason, yes ? "approve" : fix ? "ask" : "decline");
  set({ log: logged(note({ act: yes ? "approved" : fix ? "asked" : "declined", title: c.title, shop: c.shop, item: c, proof, ...why })) });
}

/** Super admin only: takes a request away for good reason. The seller is told, and it can be brought back. */
export function remove(c: Case, reason: string) {
  if (office().who !== "super") return;
  carry(c, false, `Removed by the super admin: ${reason}`);
  set({ log: logged(note({ act: "removed", title: c.title, shop: c.shop, item: c, reason })) });
}

/** Super admin only: puts things back as they were before an answer, and the request waits again. */
export function undo(id: string): string | null {
  const o = office();
  const e = o.log.find((x) => x.id === id);
  if (o.who !== "super" || !e?.item || e.undone) return "This can't be undone.";
  const c = e.item;
  const ok = c.sample ? true : c.dept === "verify" ? reopenCheck(c.at) : c.dept === "names" ? reopenName(c.lines[0]?.from ?? "", c.lines[0]?.to ?? "", c.at, e.act === "approved") : reopenChange(c.id);
  if (!ok) return "The shop has changed this again since then, so it can't be undone here.";
  const log = logged(note({ act: "undone", title: c.title, shop: c.shop })).map((x) => (x.id === id ? { ...x, undone: true as const } : x));
  set({ log, ...(c.sample ? { samples: [c, ...(o.samples ?? [])] } : {}) });
  return null;
}

export function giveDept(dept: Dept, to: AdminId) {
  const o = office();
  if (o.who !== "super" || o.holds[dept] === to) return;
  set({ holds: { ...o.holds, [dept]: to }, log: logged(note({ act: "team", title: `${DEPTS[dept].title} given to ${deskName(to)}`, shop: `Was with ${deskName(o.holds[dept])}` })) });
}
export function pause(a: AdminId, off: boolean) {
  const o = office();
  if (o.who !== "super") return;
  set({ off: off ? [...o.off.filter((x) => x !== a), a] : o.off.filter((x) => x !== a), log: logged(note({ act: "team", title: `${deskName(a)} ${off ? "paused" : "switched on"}`, shop: off ? "Cannot sign in" : "Can sign in again" })) });
}
