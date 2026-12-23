import type { Change } from "../account/client";
import { formatDrawDate } from "../domain/time";
import { formatRupees, PRIZES, round2, type TierId } from "../ledger/domain";
import { istDate } from "../premium/draws";
import { SLOT_LABEL, type StockBatch } from "../premium/receipt";
import { premiumStore } from "../premium/store";
import { ledgerTwin, pad5, rangeText, refundOf, soldOf, ticketsIn, type Bundle, type BundleOutcome, type CreditEntry, type Edit } from "./domain";
import { shopLedgerStore, type ShopLedger } from "./store";

/**
 * The only ways to change something already in the book. Each is plain data, so
 * a change to a locked day can wait for the admin and be worked out again
 * against the book as it is then. Working one out changes nothing until it is
 * applied, and applying it also writes what it was before in the history,
 * which nothing here can delete.
 */
export type Op =
  /** Tickets of some numbers kept or returned; the rest of each number is sold. */
  | { kind: "counts"; bundle: string; set: { num: string; kept: number; returned: number }[]; /** Who bought the ones marked sold. */ who?: string }
  | ({ kind: "purchase"; bundle: string } & Pick<Bundle, "supplier" | "buyPrice" | "sellPrice" | "paid">)
  | { kind: "sale"; bundle: string; nums: number[]; who: string; price: number; credit: boolean }
  | { kind: "first"; bundle: string; first: Bundle["first"] | null }
  | { kind: "collect"; items: { bundle: string; key: string }[]; yes: boolean }
  /** Winning tickets of one number the shop paid the customer for. */
  | { kind: "cash"; bundle: string; key: string; tickets: number }
  /** How much of one amount on credit has been paid by now. */
  | { kind: "pay"; credit?: string; bundle?: string; amount: number }
  | { kind: "refund"; bundle: string; yes: boolean }
  /** Who came with a winning ticket. */
  | { kind: "winner"; bundle: string; num: string; who: string }
  /** The customer a credit is written to, on it and on the sales behind it. */
  | { kind: "party"; credit: string; who: string };

export interface Draft { op: Op; edits: Edit[]; apply: (admin?: boolean) => void; /** The records it would change, as they would be. Null: gone. */ changes: () => Change[] }
type Pair = [field: string, from: string, to: string];
let n = 0;
const stamp = () => `e${Date.now().toString(36)}${(n++).toString(36)}`;

export const rangeOf = (b: Pick<Bundle, "from" | "to">) => (b.to > b.from ? `${pad5(b.from)}–${pad5(b.to)}` : pad5(b.from));
export const drawOf = (b: Pick<Bundle, "date" | "slot">) => `${SLOT_LABEL[b.slot]}, ${formatDrawDate(b.date, "short")}`;
export const bundleLabel = (b: Pick<Bundle, "date" | "slot" | "series" | "from" | "to">) => `${b.series} ${rangeOf(b)} · ${drawOf(b)}`;
export const askText = (r: BundleOutcome) => `Did you have ${r.firstToConfirm?.series} ${r.firstToConfirm?.number}, the 1st prize of ${drawOf(r.bundle)}?`;

const write = (item: string, label: string, pairs: Pair[], paid?: Edit["paid"]): Edit[] => {
  const at = new Date().toISOString();
  return pairs.filter(([, a, b]) => a !== b).map(([field, from, to]) => ({ id: stamp(), at, item, label, field, from, to, ...(paid && field === PAID ? { paid } : {}) }));
};
export const changeOf = (b: Bundle, pairs: Pair[]) => write(b.id, bundleLabel(b), pairs);
export const PAID = "Paid so far";
/** A count is only kept when there is something to count. */
const withCount = (m: Record<string, number> | undefined, key: string, v: number): Record<string, number> => {
  const rest = Object.entries(m ?? {}).filter(([k]) => k !== key);
  return Object.fromEntries(v ? [...rest, [key, v] as const] : rest);
};
const tidy = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 40);
const UNNAMED = "Unknown customer";
const how = (p: "now" | "credit") => (p === "credit" ? "On credit" : "Cash");
const book = () => shopLedgerStore().get();
const bundleOf = (id: string) => book().bundles.find((b) => b.id === id);
const batchOf = (b: Bundle): StockBatch | undefined => premiumStore().get().seller.batches.find((x) => ledgerTwin(x, book().bundles)?.id === b.id);
const setBatch = (next: StockBatch) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: s.seller.batches.map((b) => (b.id === next.id ? next : b)) } }));
const swap = (s: ShopLedger, next: Bundle): ShopLedger => ({ ...s, bundles: s.bundles.map((b) => (b.id === next.id ? next : b)) });

const draft = (op: Op, edits: Edit[], fn: (s: ShopLedger) => ShopLedger, batch?: StockBatch): Draft => ({
  op, edits,
  apply: (admin) => {
    if (!edits.length) return;
    if (batch) setBatch(batch);
    shopLedgerStore().edit(admin ? edits.map((e) => ({ ...e, admin: true as const })) : edits, fn);
  },
  changes: () => {
    const [was, next] = [book(), fn(book())];
    const diff = (kind: "bundle" | "credit", a: { id: string }[], b: { id: string }[]): Change[] => [
      ...b.filter((x) => !a.includes(x)).map((x) => ({ kind, id: x.id, v: 0, body: x as unknown as Change["body"] })),
      ...a.filter((x) => !b.some((y) => y.id === x.id)).map((x) => ({ kind, id: x.id, v: 0, body: null }))
    ];
    return [...(batch ? [{ kind: "batch" as const, id: batch.id, v: 0, body: batch as unknown as Change["body"] }] : []), ...diff("bundle", was.bundles, next.bundles), ...diff("credit", was.credit, next.credit)];
  }
});
const ofBundle = (op: Op, edits: Edit[], next: Bundle) => draft(op, edits, (s) => swap(s, next));

/** Amounts on credit worked out again after the sales behind them changed. One with nothing left goes away. */
function rebill(credit: CreditEntry[], ids: Set<string>, batch: StockBatch, b: Bundle): { credit: CreditEntry[]; pairs: Pair[] } {
  const pairs: Pair[] = [];
  const next = credit.flatMap((e) => {
    if (!ids.has(e.id)) return [e];
    const mine = (batch.sales ?? []).filter((s) => s.credit === e.id);
    const tickets = mine.reduce((sum, s) => sum + soldOf(b, pad5(s.n)), 0);
    const amount = round2(mine.reduce((sum, s) => sum + soldOf(b, pad5(s.n)) * (s.price ?? b.sellPrice), 0));
    pairs.push([`${e.party}, on credit`, formatRupees(e.amount), formatRupees(amount)]);
    if (!amount) return [];
    return [{ ...e, amount, ...(e.settled ? { settled: Math.min(e.settled, amount) } : {}), note: noteOf(b, mine.map((s) => s.n), tickets) }];
  });
  return { credit: next, pairs };
}
const noteOf = (b: Bundle, nums: number[], tickets: number) => `${b.series} ${rangeText(nums)}, ${tickets} ${tickets === 1 ? "ticket" : "tickets"}`;

const stateText = (b: Bundle, num: string) => {
  const parts = [[soldOf(b, num), "sold"], [b.returned?.[num] ?? 0, "returned"], [b.unsold[num] ?? 0, "not returned"]] as const;
  return parts.filter(([k]) => k).map(([k, w]) => `${k} ${w}`).join(", ");
};
function counts(op: Extract<Op, { kind: "counts" }>, b: Bundle): Draft {
  let unsold = { ...b.unsold };
  let returned = { ...b.returned };
  const nums = op.set.filter((x) => Number(x.num) >= b.from && Number(x.num) <= b.to);
  for (const x of nums) {
    const back = Math.max(0, Math.min(x.returned, b.perNumber));
    returned = withCount(returned, x.num, back);
    unsold = withCount(unsold, x.num, Math.max(0, Math.min(x.kept, b.perNumber - back)));
  }
  const at = new Date().toISOString();
  const batch = batchOf(b);
  const who = tidy(op.who ?? "");
  // A number on credit already has its customer, whose dues hang on the name.
  const named = new Set(!who ? [] : nums.map((x) => Number(x.num)).filter((k) => soldOf({ ...b, unsold, returned }, pad5(k)) > 0 && batch && !batch.sales?.some((s) => s.n === k && s.credit)));
  const moved = nums.some((x) => (b.returned?.[x.num] ?? 0) !== (returned[x.num] ?? 0));
  const next: Bundle = { ...b, unsold, returned, unsoldAt: at, ...(moved ? { returnedAt: at } : {}), ...(b.winners ? { winners: Object.fromEntries(Object.entries(b.winners).filter(([k]) => !named.has(Number(k)))) } : {}) };
  // Numbers that change in the same way are one line.
  const same = new Map<string, { from: string; to: string; nums: number[] }>();
  for (const { num } of nums) {
    const [from, to] = [stateText(b, num), stateText(next, num)];
    if (from === to) continue;
    const g = same.get(`${from}|${to}`) ?? { from, to, nums: [] };
    g.nums.push(Number(num));
    same.set(`${from}|${to}`, g);
  }
  const pairs: Pair[] = [...same.values()].map((g) => [rangeText(g.nums), g.from, g.to]);
  if (!batch) return ofBundle(op, changeOf(b, pairs), next);
  const had = new Map((batch.sales ?? []).map((s) => [s.n, s]));
  if (named.size) pairs.push(["Customer", [...new Set([...named].map((k) => b.winners?.[pad5(k)] ?? had.get(k)?.who ?? UNNAMED))].join(", "), who]);
  const touched = new Set(nums.map((x) => Number(x.num)));
  const isSold = (k: number) => soldOf(next, pad5(k)) > 0;
  const after: StockBatch = {
    ...batch,
    sold: [...batch.sold.filter((k) => !touched.has(k)), ...[...touched].filter(isSold)].sort((x, y) => x - y),
    returned: [...(batch.returned ?? []).filter((k) => !touched.has(k)), ...[...touched].filter((k) => returned[pad5(k)] === b.perNumber)].sort((x, y) => x - y),
    sales: [
      ...(batch.sales ?? []).filter((s) => !named.has(s.n) && (!touched.has(s.n) || isSold(s.n))),
      ...[...named].map((k) => ({ ...(had.get(k) ?? { n: k, at: Date.now(), price: b.sellPrice }), who }))
    ]
  };
  const ids = new Set((batch.sales ?? []).filter((s) => touched.has(s.n) && s.credit).map((s) => s.credit as string));
  const bill = rebill(book().credit, ids, after, next);
  return draft(op, changeOf(b, [...pairs, ...bill.pairs]), (s) => ({ ...swap(s, next), credit: bill.credit }), after);
}

function purchase(op: Extract<Op, { kind: "purchase" }>, b: Bundle): Draft {
  const { supplier, buyPrice, sellPrice, paid } = op;
  const most = Math.max(0, round2(ticketsIn(b) * buyPrice));
  const paidSoFar = paid === "credit" ? Math.min(b.paidSoFar ?? 0, most) : 0;
  const pairs: Pair[] = [["Agency", b.supplier, supplier], ["Price per ticket", formatRupees(b.buyPrice), formatRupees(buyPrice)], ["Usual selling price", formatRupees(b.sellPrice), formatRupees(sellPrice)], ["Payment", how(b.paid), how(paid)]];
  return ofBundle(op, changeOf(b, pairs), { ...b, supplier, buyPrice, sellPrice, paid, paidSoFar });
}

/** Who bought these numbers, at what price, and whether they have paid. */
function sale(op: Extract<Op, { kind: "sale" }>, b: Bundle): Draft | null {
  const batch = batchOf(b);
  const nums = op.nums.filter((k) => soldOf(b, pad5(k)) > 0);
  if (!batch || !nums.length) return null;
  const { price, credit } = op;
  const who = tidy(op.who);
  if (credit && !who) return null;
  const mine = new Set(nums);
  const had = new Map((batch.sales ?? []).map((s) => [s.n, s]));
  const entryOf = (k: number) => book().credit.find((e) => e.id === had.get(k)?.credit);
  const tickets = nums.reduce((s, k) => s + soldOf(b, pad5(k)), 0);
  const amount = round2(tickets * price);
  const now = Date.now();
  // The whole of one earlier credit stays that credit; part of one becomes its own.
  const first = entryOf(nums[0] ?? -1);
  const whole = first && nums.every((k) => had.get(k)?.credit === first.id) && (batch.sales ?? []).every((s) => s.credit !== first.id || mine.has(s.n)) ? first : undefined;
  const wasDue = (e: CreditEntry | undefined) => !!e && (e.settled ?? 0) < e.amount;
  const settled = !whole ? 0 : !credit ? amount : wasDue(whole) ? Math.min(whole.settled ?? 0, amount) : 0;
  const id = whole?.id ?? (credit ? `cr${now.toString(36)}${nums[0] ?? 0}` : undefined);
  const after: StockBatch = {
    ...batch,
    sold: [...new Set([...batch.sold, ...nums])].sort((x, y) => x - y),
    sales: [...(batch.sales ?? []).filter((s) => !mine.has(s.n)), ...nums.map((k) => ({ n: k, at: had.get(k)?.at ?? now, price, ...(who ? { who } : {}), ...(id ? { credit: id } : {}) }))]
  };
  const others = new Set(nums.map((k) => had.get(k)?.credit).filter((x): x is string => !!x && x !== whole?.id));
  const bill = rebill(book().credit, others, after, b);
  const entry: CreditEntry | null = id ? { ...(whole ?? { id, kind: "customer", type: "given", date: istDate(now), addedAt: new Date(now).toISOString() }), party: who || (whole?.party ?? ""), amount, settled, note: noteOf(b, nums, tickets) } : null;
  const each = (f: (k: number) => string) => [...new Set(nums.map(f))].join(", ");
  const edits = write(b.id, `${b.series} ${rangeText(nums)} · ${drawOf(b)}`, [
    ["Customer", each((k) => b.winners?.[pad5(k)] ?? had.get(k)?.who ?? UNNAMED), who || UNNAMED],
    ["Price per ticket", each((k) => formatRupees(had.get(k)?.price ?? b.sellPrice)), formatRupees(price)],
    ["Payment", each((k) => (wasDue(entryOf(k)) ? "On credit" : "Paid")), credit && settled < amount ? "On credit" : "Paid"],
    ...(whole ? [[PAID, formatRupees(whole.settled ?? 0), formatRupees(settled)] as Pair] : []), ...bill.pairs
  ], whole ? { kind: "customer", party: who || whole.party, amount: round2(settled - (whole.settled ?? 0)) } : undefined);
  // The name typed now is the one that counts.
  const winners = Object.entries(b.winners ?? {}).filter(([k]) => !mine.has(Number(k)));
  const next: Bundle = b.winners ? { ...b, winners: Object.fromEntries(winners) } : b;
  return draft(op, edits, (s) => ({ ...(next === b ? s : swap(s, next)), credit: !entry ? bill.credit : whole ? bill.credit.map((e) => (e.id === whole.id ? entry : e)) : [entry, ...bill.credit] }), after);
}

const firstText = (f: Bundle["first"] | null) => (!f ? "Not answered" : !f.held ? "Not held" : f.returned ? "Held, returned" : f.unsold ? "Held, not sold" : "Held, sold");
const tierText = (key: string) => { const [num = "", tier] = key.split("|"); return `${num}, ${PRIZES.find((p) => p.id === (tier as TierId))?.label ?? "prize"}`; };

function collect(op: Extract<Op, { kind: "collect" }>): Draft {
  const by = new Map<string, Bundle>();
  const edits: Edit[] = [];
  for (const { bundle, key } of op.items) {
    const b = by.get(bundle) ?? bundleOf(bundle);
    if (!b) continue;
    const [paid, back, got] = [b.cashed?.[key] ?? 0, b.cashBack?.[key] ?? 0, !!b.collected?.includes(key)];
    const text = (yes: boolean, of: number) => (!yes ? "Not collected" : of < paid ? "Partly collected" : "Collected");
    edits.push(...changeOf(b, [[`${tierText(key)} money`, text(got, back), text(op.yes, paid)]]));
    const cashBack = withCount(b.cashBack, key, op.yes ? paid : 0);
    by.set(bundle, { ...b, collected: [...(b.collected ?? []).filter((k) => k !== key), ...(op.yes ? [key] : [])], cashBack });
  }
  return draft(op, edits, (s) => ({ ...s, bundles: s.bundles.map((b) => by.get(b.id) ?? b) }));
}

function cash(op: Extract<Op, { kind: "cash" }>, b: Bundle): Draft {
  const [num = ""] = op.key.split("|");
  const most = soldOf(b, num);
  const now = Math.max(0, Math.min(op.tickets, most));
  const text = (k: number) => (k ? `${k} of ${most} tickets` : "Not paid");
  const cashed = withCount(b.cashed, op.key, now);
  const cashBack = withCount(b.cashBack, op.key, Math.min(now, b.cashBack?.[op.key] ?? 0));
  return ofBundle(op, changeOf(b, [[`${tierText(op.key)} paid to customer`, text(b.cashed?.[op.key] ?? 0), text(now)]]), { ...b, cashed, cashBack });
}

function winner(op: Extract<Op, { kind: "winner" }>, b: Bundle): Draft | null {
  const who = tidy(op.who);
  const sold = batchOf(b)?.sales?.find((s) => s.n === Number(op.num))?.who;
  const was = b.winners?.[op.num] ?? sold;
  if (!who || !soldOf(b, op.num)) return null;
  return ofBundle(op, changeOf(b, [[`${op.num}, customer`, was ?? UNNAMED, who]]), { ...b, winners: { ...b.winners, [op.num]: who } });
}

const salesOn = (id: string) => premiumStore().get().seller.batches.find((x) => (x.sales ?? []).some((s) => s.credit === id));
function party(op: Extract<Op, { kind: "party" }>): Draft | null {
  const who = tidy(op.who);
  const e = book().credit.find((x) => x.id === op.credit);
  if (!e || !who) return null;
  const batch = salesOn(e.id);
  const after = batch ? { ...batch, sales: (batch.sales ?? []).map((s) => (s.credit === e.id ? { ...s, who } : s)) } : undefined;
  return draft(op, write(e.id, `${e.party || UNNAMED}${e.note ? ` · ${e.note}` : ""}`, [["Customer", e.party || UNNAMED, who]]), (s) => ({ ...s, credit: s.credit.map((x) => (x.id === e.id ? { ...x, party: who } : x)) }), after);
}

function pay(op: Extract<Op, { kind: "pay" }>): Draft | null {
  const e = op.credit ? book().credit.find((x) => x.id === op.credit) : undefined;
  if (e) {
    const [was, now] = [e.settled ?? 0, Math.max(0, Math.min(op.amount, e.amount))];
    const edits = write(e.id, `${e.party}${e.note ? ` · ${e.note}` : ""}`, [[PAID, formatRupees(was), formatRupees(now)]], { kind: e.kind, party: e.party, amount: round2(now - was) });
    return draft(op, edits, (s) => ({ ...s, credit: s.credit.map((x) => (x.id === e.id ? { ...x, settled: now } : x)) }));
  }
  const b = op.bundle ? bundleOf(op.bundle) : undefined;
  if (!b || b.paid !== "credit") return null;
  const [was, now] = [b.paidSoFar ?? 0, Math.max(0, Math.min(op.amount, Math.max(owedOn(b), b.paidSoFar ?? 0)))];
  return ofBundle(op, write(b.id, bundleLabel(b), [[PAID, formatRupees(was), formatRupees(now)]], { kind: "supplier", party: b.supplier, amount: round2(now - was) }), { ...b, paidSoFar: now });
}
/** What stock on credit comes to once its returns are taken off. */
export const owedOn = (b: Bundle) => Math.max(0, round2(ticketsIn(b) * b.buyPrice - refundOf(b)));

/** Works a change out against the book as it is now. Nothing when the tickets are gone. */
export function draftOf(op: Op): Draft | null {
  if (op.kind === "collect") return collect(op);
  if (op.kind === "pay") return pay(op);
  if (op.kind === "party") return party(op);
  const b = bundleOf(op.bundle);
  if (!b) return null;
  switch (op.kind) {
    case "counts": return counts(op, b);
    case "purchase": return purchase(op, b);
    case "sale": return sale(op, b);
    case "cash": return cash(op, b);
    case "winner": return winner(op, b);
    case "refund": return ofBundle(op, changeOf(b, [["Refund received", b.refundReceived ? "Yes" : "No", op.yes ? "Yes" : "No"]]), { ...b, refundReceived: op.yes });
    case "first": {
      const next = { ...b };
      delete next.first;
      return ofBundle(op, changeOf(b, [["1st prize series", firstText(b.first), firstText(op.first)]]), op.first ? { ...next, first: op.first } : next);
    }
  }
}

/* ---------------- What is still open, and what only the admin can change ---------------- */

export const monthOf = (date: string) => date.slice(0, 7);
/** Tickets, sales and purchases close at the end of their draw day; prizes at the end of the month of the draw. */
export function isLocked(op: Op, now: number): boolean {
  const today = istDate(now);
  const dateOf = (id: string) => bundleOf(id)?.date ?? "";
  const doneToday = (item: string, field: string) => book().history.some((e) => e.item === item && e.field === field && istDate(Date.parse(e.at)) === today);
  switch (op.kind) {
    case "counts": case "purchase": case "sale": return dateOf(op.bundle) < today;
    case "first": case "cash": case "winner": return monthOf(dateOf(op.bundle)) < monthOf(today);
    case "collect": return op.items.some((x) => monthOf(dateOf(x.bundle)) < monthOf(today));
    // Money still owed can always be paid. Once it is settled, a slip can be put right the same day.
    case "pay": {
      const e = book().credit.find((x) => x.id === op.credit);
      const b = op.bundle ? bundleOf(op.bundle) : undefined;
      const settled = e ? (e.settled ?? 0) >= e.amount : b ? (b.paidSoFar ?? 0) >= owedOn(b) : false;
      // The agency giving back what was paid too much is money moving, not a correction.
      if (b && op.amount >= owedOn(b)) return false;
      return settled && !doneToday((e ?? b)?.id ?? "", PAID);
    }
    case "party": {
      const e = book().credit.find((x) => x.id === op.credit);
      return (salesOn(op.credit)?.drawDate ?? e?.date ?? "") < today;
    }
    case "refund": return !!bundleOf(op.bundle)?.refundReceived && !doneToday(op.bundle, "Refund received");
  }
}

export function askAdmin(d: Draft, why: string) {
  const note = why.replace(/\s+/g, " ").trim().slice(0, 120);
  shopLedgerStore().patch((s) => ({ ...s, requests: [{ id: `r${stamp()}`, at: new Date().toISOString(), op: d.op, changes: d.changes(), edits: d.edits, status: "waiting", ...(note ? { why: note } : {}) }, ...s.requests] }));
}
export const takeBack = (id: string) => shopLedgerStore().patch((s) => ({ ...s, requests: s.requests.filter((r) => r.id !== id || r.status !== "waiting") }));
const bodyOf = (c: Change) => {
  const all: { id: string }[] = c.kind === "batch" ? premiumStore().get().seller.batches : c.kind === "bundle" ? book().bundles : book().credit;
  return (all.find((x) => x.id === c.id) ?? null) as Change["body"];
};
const put = <T extends { id: string }>(all: T[], kind: Change["kind"], to: Change[]): T[] => {
  const mine = to.filter((c) => c.kind === kind);
  const by = new Map(mine.map((c) => [c.id, c.body as unknown as T | null]));
  return [...mine.flatMap((c) => (c.body && !all.some((x) => x.id === c.id) ? [c.body as unknown as T] : [])), ...all.flatMap((x) => { const b = by.get(x.id); return b === undefined ? [x] : b ? [b] : []; })];
};
/** The super admin takes an answer back: the records are as they were and the request waits again. False if they changed since. The history keeps both. */
export function reopenChange(id: string): boolean {
  const r = book().requests.find((x) => x.id === id && x.status !== "waiting");
  if (!r?.op) return false;
  if (r.status === "approved") {
    const u = r.undo;
    if (!u || u.after.some((c) => JSON.stringify(bodyOf(c)) !== JSON.stringify(c.body))) return false;
    if (u.before.some((c) => c.kind === "batch")) premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: put(s.seller.batches, "batch", u.before) } }));
    const at = new Date().toISOString();
    shopLedgerStore().edit(r.edits.map((e) => ({ id: stamp(), at, item: e.item, label: e.label, field: e.field, from: e.to, to: e.from, admin: true as const })), (s) => ({ ...s, bundles: put(s.bundles, "bundle", u.before), credit: put(s.credit, "credit", u.before) }));
  }
  shopLedgerStore().patch((s) => ({ ...s, requests: s.requests.map((x) => (x.id === id ? { id, at: x.at, ...(x.op ? { op: x.op } : {}), ...(x.changes ? { changes: x.changes } : {}), edits: x.edits, ...(x.why ? { why: x.why } : {}), status: "waiting" as const } : x)) }));
  return true;
}
/** The admin's answer. A yes makes the change against the book as it is now. */
export function answerChange(id: string, ok: boolean, reason?: string) {
  const r = book().requests.find((x) => x.id === id && x.status === "waiting");
  if (!r) return;
  const d = ok && r.op ? draftOf(r.op) : null;
  const done = !!d?.edits.length;
  // Kept so that the super admin can take a yes back.
  const after = done ? d.changes() : [];
  const undo = done ? { undo: { before: after.map((c) => ({ ...c, body: bodyOf(c) })), after } } : {};
  if (done) d.apply(true);
  const why = ok && !done ? "There was nothing left to change" : reason;
  shopLedgerStore().patch((s) => ({ ...s, requests: s.requests.map((x) => (x.id === id ? { ...x, status: done ? "approved" : "declined", answeredAt: new Date().toISOString(), ...undo, ...(why ? { reason: why } : {}) } : x)) }));
}
