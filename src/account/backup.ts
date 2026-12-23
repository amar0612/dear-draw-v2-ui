import { useSyncExternalStore } from "react";
import { premiumStore } from "../premium/store";
import { isBundle, isCredit, shopLedgerStore, type ChangeRequest } from "../seller/store";
import type { Edit } from "../seller/domain";
import type { StockBatch } from "../premium/receipt";
import { account, AccountError, say, type Body, type Change, type Kind, type ServerRequest } from "./client";
import { session, useSession } from "./session";

/**
 * Keeps the online copy of the shop the same as this phone. Each round takes
 * what is newer online, then sends what changed here. The server decides what
 * is locked: anything it refuses for that is asked of the admin instead.
 */
interface State {
  /** Whose copy this phone holds. Another person's sign-in never mixes with it. */
  owner?: string;
  rev: number;
  /** What was last the same on both sides: version, and a hash of the record. */
  seen: Record<string, { v: number; h: string }>;
  at?: string;
  firstDone?: boolean;
  /** Requests handed in, by their id on this phone. */
  asked: string[];
  /** Locked changes made while offline, waiting for the admin: record -> request. */
  late: Record<string, { h: string; request: string }>;
  /** Records the server cannot accept as they are, so they are not sent again until they change. */
  refused: Record<string, string>;
  /** This phone's copies that another phone's newer ones replaced, newest first. */
  kept: { at: string; kind: Kind; id: string; body: Body }[];
}
const KEY = "dd.backup.v1";
const EMPTY: State = { rev: 0, seen: {}, asked: [], late: {}, refused: {}, kept: [] };
const SAMPLE = /^(desk-)?sample-/;

export interface BackupView { phase: "off" | "saving" | "saved" | "failed" | "other"; at?: string; message?: string; late: number; replaced: number; refused: number }
let state: State | null = null;
let view: BackupView = { phase: "off", late: 0, replaced: 0, refused: 0 };
const listeners = new Set<() => void>();

const load = (): State => {
  if (state) return state;
  try { state = { ...EMPTY, ...(JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null) }; } catch { state = { ...EMPTY }; }
  return state;
};
function save(next: State) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* the next round compares again */ }
}
function show(v: Partial<BackupView>) {
  const s = load();
  view = { ...view, late: Object.keys(s.late).length, replaced: s.kept.length, refused: Object.keys(s.refused).length, ...(s.at ? { at: s.at } : {}), ...v };
  listeners.forEach((l) => l());
}

/** The same text for the same record, whatever order its fields come in. */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(",")}]`;
  if (x && typeof x === "object") return `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
  return JSON.stringify(x) ?? "null";
}
export function hash(x: unknown): string {
  const s = stable(x);
  let [a, b] = [0x811c9dc5, 0x1505];
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = (Math.imul(b, 33) + c) | 0; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
}
const keyOf = (r: { kind: string; id: string }) => `${r.kind}|${r.id}`;
const split = (k: string) => { const i = k.indexOf("|"); return { kind: k.slice(0, i) as Kind, id: k.slice(i + 1) }; };

/** Everything on this phone that belongs in the backup. The made-up shop is left out, except in practice. */
function here(practice: boolean): Map<string, Body> {
  const { seller } = premiumStore().get();
  const s = shopLedgerStore().get();
  const out = new Map<string, Body>();
  const put = (kind: Kind, id: string, x: object) => { if (practice || !SAMPLE.test(id)) out.set(`${kind}|${id}`, x as Body); };
  if ((seller.name.trim() || seller.loc) && (practice || !seller.batches.some((b) => SAMPLE.test(b.id)))) out.set("shop|shop", { name: seller.name, ...(seller.loc ? { loc: seller.loc } : {}), ...(seller.theme ? { theme: seller.theme } : {}) });
  for (const b of seller.batches) put("batch", b.id, b);
  for (const b of s.bundles) put("bundle", b.id, b);
  for (const c of s.credit) if (practice || !SAMPLE.test(c.note ?? "")) put("credit", c.id, c);
  for (const e of s.history) if (practice || !SAMPLE.test(e.item)) put("edit", e.id, e);
  return out;
}

/** Writes records from the server into the app, all in one go so nothing is seen half restored. */
function writeHere(changes: Map<string, Body | null>) {
  if (!changes.size) return;
  const of = (kind: Kind) => new Map([...changes].filter(([k]) => split(k).kind === kind).map(([k, b]) => [split(k).id, b]));
  const merge = <T extends { id: string }>(old: T[], next: Map<string, Body | null>, ok: (x: unknown) => boolean): T[] => {
    const good = [...next.values()].filter((b) => b && ok(b)) as unknown as T[];
    const replaced = new Map(good.map((b) => [b.id, b]));
    return [...good.filter((b) => !old.some((o) => o.id === b.id)), ...old.filter((o) => next.get(o.id) !== null || !next.has(o.id)).map((o) => replaced.get(o.id) ?? o)];
  };
  const edits = of("edit");
  shopLedgerStore().patch((s) => ({
    ...s, bundles: merge(s.bundles, of("bundle"), isBundle), credit: merge(s.credit, of("credit"), isCredit),
    history: edits.size ? merge<Edit>(s.history, edits, () => true).sort((a, b) => b.at.localeCompare(a.at)) : s.history
  }));
  const batches = of("batch");
  const shop = changes.get("shop|shop") as { name?: string; loc?: { x: number; y: number }; theme?: string } | null | undefined;
  if (batches.size || shop) {
    premiumStore().update((p) => ({
      ...p, seller: { ...p.seller, ...(shop ? { name: shop.name ?? "", loc: shop.loc ?? null, hasOpened: true, ...(shop.theme ? { theme: shop.theme } : {}) } : {}),
        batches: merge<StockBatch>(p.seller.batches, batches, (b) => Array.isArray((b as StockBatch).sold)) }
    }));
  }
}

const without = <T,>(m: Record<string, T>, k: string): Record<string, T> => Object.fromEntries(Object.entries(m).filter(([x]) => x !== k));
const nameId = (at: number) => `n${at.toString(36)}`;

/** The admin's answers, put beside the requests on this phone. One this phone handed in and no longer has was taken back. */
function answers(list: ServerRequest[], asked: string[]) {
  const by = new Map(list.map((r) => [r.client_id, r]));
  const has = shopLedgerStore().get().requests;
  const news = has.some((r) => { const a = by.get(r.id); return a && a.status !== r.status; });
  const missing = list.filter((r) => r.what === "ledger" && r.edits.length && !r.client_id.startsWith("late-") && !asked.includes(r.client_id) && !has.some((x) => x.id === r.client_id));
  if (news || missing.length) {
    shopLedgerStore().patch((s) => ({
      ...s, requests: [...s.requests.map((r) => { const a = by.get(r.id); return a && a.status !== r.status ? { ...r, status: a.status, ...(a.decided_at ? { answeredAt: a.decided_at } : {}), ...(a.reason ? { reason: a.reason } : {}) } : r; }),
        ...missing.map((r): ChangeRequest => ({ id: r.client_id, at: r.created_at, edits: r.edits as unknown as Edit[], status: r.status, ...(r.why ? { why: r.why } : {}), ...(r.reason ? { reason: r.reason } : {}), ...(r.decided_at ? { answeredAt: r.decided_at } : {}) }))]
        .sort((a, b) => b.at.localeCompare(a.at))
    }));
  }
  const { nameRequest: n } = premiumStore().get().seller;
  const a = n?.status === "waiting" ? by.get(nameId(n.at)) : undefined;
  if (n && a && a.status !== "waiting") {
    premiumStore().update((p) => ({ ...p, seller: { ...p.seller,
      nameRequest: a.status === "approved" ? null : { ...n, status: "declined", ...(a.reason ? { reason: a.reason } : {}) },
      nameLog: [{ from: p.seller.name === n.name ? "" : p.seller.name, to: n.name, at: Date.now(), ok: a.status === "approved", ...(a.reason ? { reason: a.reason } : {}) }, ...(p.seller.nameLog ?? [])].slice(0, 20) } }));
  }
}

async function round(a: NonNullable<ReturnType<typeof account>>): Promise<boolean> {
  let s = load();
  let local = here(a.practice);
  // The app's data was cleared but the notes about the backup were not: bring everything back rather than delete it online.
  const stock = (m: Iterable<string>) => [...m].filter((k) => !k.startsWith("edit|") && !k.startsWith("shop|")).length;
  if (stock(Object.keys(s.seen)) >= 2 && stock(local.keys()) === 0) { s = { ...s, rev: 0, seen: {}, late: {}, refused: {} }; }

  // 1. What is newer online.
  const news: Change[] = [];
  let requests: ServerRequest[] = [];
  let rev = s.rev;
  for (;;) {
    const p = await a.pull(rev);
    news.push(...p.records);
    requests = p.requests;
    rev = p.rev;
    if (!p.more) { if (p.backed_up_at) s = { ...s, at: p.backed_up_at }; break; }
  }
  // Offline changes the admin answered: the server's copy counts from here on.
  let late = { ...s.late };
  let seen = { ...s.seen };
  const undo = new Map<string, Body | null>();
  let reread = false;
  for (const [k, l] of Object.entries(late)) {
    const r = requests.find((x) => x.client_id === l.request);
    if (!r || r.status === "waiting") continue;
    late = without(late, k);
    if (r.status === "declined") {
      if (seen[k]) { seen = without(seen, k); reread = true; } else undo.set(k, null);
      local.delete(k);
    }
  }
  if (reread) { news.length = 0; rev = 0; for (;;) { const p = await a.pull(rev); news.push(...p.records); rev = p.rev; if (!p.more) break; } }

  local = new Map([...here(a.practice)].filter(([k]) => local.has(k)));
  const write = new Map<string, Body | null>(undo);
  const kept = [...s.kept];
  for (const r of news) {
    const k = keyOf(r);
    const mine = local.get(k);
    const h = r.body ? hash(r.body) : "";
    const was = seen[k];
    // Read again, but not changed since: what is on this phone is newer.
    if (was && was.v === r.v) continue;
    seen[k] = { v: r.v, h };
    if (mine ? hash(mine) === h : !r.body) continue;
    // Both changed: the online copy is kept, and this phone's is put aside.
    if (mine && !late[k] && was?.h !== hash(mine)) kept.unshift({ at: new Date().toISOString(), kind: r.kind, id: r.id, body: mine });
    write.set(k, r.body);
  }
  writeHere(write);
  answers(requests, s.asked);
  s = { ...s, rev, seen, late, kept: kept.slice(0, 50) };
  save(s);

  // 2. What changed here.
  const now = here(a.practice);
  const out: Change[] = [];
  for (const [k, body] of now) {
    const h = hash(body);
    if (seen[k]?.h === h || s.refused[k] === h || late[k]?.h === h || (split(k).kind === "edit" && (seen[k] || (body.admin && !a.practice)))) continue;
    out.push({ ...split(k), v: seen[k]?.v ?? 0, body });
  }
  for (const [k, x] of Object.entries(seen)) if (x.h && !now.has(k) && !k.startsWith("edit|") && !k.startsWith("shop|") && late[k]?.h !== "") out.push({ ...split(k), v: x.v, body: null });
  const refused = Object.fromEntries(Object.entries(s.refused).filter(([k, h]) => now.has(k) && hash(now.get(k)) === h));
  const locked: Change[] = [];
  let again = false;
  const parts: Change[][] = [[]];
  let size = 0;
  for (const c of out) {
    const n = JSON.stringify(c).length;
    if ((parts.at(-1) ?? []).length >= 100 || (size > 0 && size + n * 3 > 900_000)) { parts.push([]); size = 0; }
    parts.at(-1)?.push(c);
    size += n * 3;
  }
  for (const [i, part] of parts.entries()) {
    if (!part.length && s.firstDone) continue;
    const r = await a.push(part, i === parts.length - 1);
    let saved = 0;
    for (const x of r.results) {
      const k = keyOf(x);
      const sent = part.find((c) => keyOf(c) === k);
      if (!sent) continue;
      if (x.result === "saved") { seen[k] = { v: x.v ?? 0, h: sent.body ? hash(sent.body) : "" }; saved++; }
      else if (x.result === "conflict") again = true;
      else if (x.result === "locked" && x.kind !== "edit") locked.push(sent);
      else if (sent.body) refused[k] = hash(sent.body);
    }
    // Only this phone wrote since the last look, so there is nothing to read back.
    s = { ...s, seen, refused, late, at: r.backed_up_at, firstDone: s.firstDone || i === parts.length - 1, rev: r.rev === s.rev + saved ? r.rev : s.rev };
    save(s);
  }

  // 3. Requests: hand in new ones, take back dropped ones, and ask for what was locked.
  if (!a.practice) {
    const asked = new Set(s.asked);
    const ledger = shopLedgerStore().get();
    for (const r of ledger.requests) {
      if (r.status !== "waiting" || asked.has(r.id) || !r.changes?.length || requests.some((x) => x.client_id === r.id)) continue;
      await a.ask(r.id, r.changes, r.edits as unknown as Body[], r.why).catch(unlessRefused);
      asked.add(r.id);
    }
    const n = premiumStore().get().seller.nameRequest;
    if (n?.status === "waiting" && !asked.has(nameId(n.at))) { await a.ask(nameId(n.at), [{ kind: "shop", id: "shop", v: 0, body: { ...now.get("shop|shop"), name: n.name } }], []).catch(unlessRefused); asked.add(nameId(n.at)); }
    for (const id of asked) {
      const mine = ledger.requests.some((r) => r.id === id) || (n?.status === "waiting" && nameId(n.at) === id);
      if (mine) continue;
      if (requests.some((r) => r.client_id === id && r.status === "waiting")) await a.takeBack(id).catch(unlessRefused);
      asked.delete(id);
    }
    for (let i = 0; i < locked.length; i += 40) {
      const group = locked.slice(i, i + 40);
      const id = `late-${hash(group.map((c) => [keyOf(c), c.body]))}`;
      await a.ask(id, group, [], "Changed while this phone was offline").catch(unlessRefused);
      for (const c of group) late[keyOf(c)] = { h: c.body ? hash(c.body) : "", request: id };
    }
    s = { ...s, asked: [...asked], late };
    save(s);
  }
  return again;
}
/** An answer from the server that will not change by asking again is not worth stopping the backup for. */
const unlessRefused = (e: unknown) => { if (e instanceof AccountError && ["nothing_to_change", "request_not_found", "bad_request"].includes(e.code)) return; throw e; };

let running: Promise<void> | null = null;
export function backUpNow(): Promise<void> {
  const a = account();
  if (!a || !session().signedIn) { show({ phase: "off" }); return Promise.resolve(); }
  return (running ??= (async () => {
    const owner = session().phone ?? "";
    const s = load();
    if (s.owner && s.owner !== owner) { show({ phase: "other" }); return; }
    if (!s.owner) save({ ...s, owner });
    show({ phase: "saving", message: undefined });
    try {
      for (let i = 0; (await round(a)) && i < 2; i++);
      show({ phase: "saved" });
    } catch (e) { show({ phase: session().signedIn ? "failed" : "off", message: say(e) }); }
  })().finally(() => { running = null; }));
}

/** Another person's shop is on this phone: put it away and open this person's own. Theirs stays online. */
export function switchShop() {
  shopLedgerStore().patch(() => ({ bundles: [], credit: [], history: [], requests: [] }));
  premiumStore().update((p) => ({ ...p, seller: { ...p.seller, name: "", phone: "", loc: null, batches: [], nameRequest: null, nameLog: [], hasOpened: false } }));
  save({ ...EMPTY });
  return backUpNow();
}

let started = false;
/** Backs up soon after any change, when the phone comes back online, and now and then to hear from the admin. */
export function startBackup() {
  if (started || typeof window === "undefined") return;
  started = true;
  let timer: number | undefined;
  const soon = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(() => void backUpNow(), ms); };
  const changed = () => { if (session().signedIn) soon(4000); };
  shopLedgerStore().subscribe(changed);
  premiumStore().subscribe(changed);
  window.addEventListener("online", () => soon(500));
  document.addEventListener("visibilitychange", () => { if (session().signedIn) { if (document.visibilityState === "visible") soon(500); else void backUpNow(); } });
  window.setInterval(() => { if (session().signedIn && document.visibilityState === "visible") soon(0); }, 120_000);
  if (session().signedIn) soon(1200);
}
/** Tests only. */
export const resetBackup = () => { state = null; running = null; view = { phase: "off", late: 0, replaced: 0, refused: 0 }; };

const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export function useBackup() {
  const s = useSession();
  const v = useSyncExternalStore(subscribe, () => view, () => view);
  return { session: s, backup: v };
}
