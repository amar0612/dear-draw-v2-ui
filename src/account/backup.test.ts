import { beforeEach, describe, expect, test } from "vitest";
import { fromLngLat } from "../premium/geo";
import type { StockBatch } from "../premium/receipt";
import { premiumStore, resetPremiumStore } from "../premium/store";
import type { Bundle, CreditEntry } from "../seller/domain";
import { askAdmin, draftOf, takeBack, type Draft } from "../seller/edits";
import { shopLedgerStore } from "../seller/store";
import { backUpNow, resetBackup, switchShop } from "./backup";
import { createAccount, setAccount, type Account, type Change, type Kind, type ServerRequest } from "./client";
import { about, describe as inWords } from "./describe";
import { createPracticeAccount } from "./practice";
import { resetSession, setSession } from "./session";

/** A stand-in for the server, with a lock that the test decides. */
function server() {
  const db = new Map<string, Change & { rev: number }>();
  let rev = 0;
  const s = {
    db, requests: [] as ServerRequest[], locked: (c: Change) => c.id === "", down: false, pushes: 0, back: [] as string[],
    /** Another phone, or the admin, writes. */
    write(kind: Kind, id: string, body: Change["body"]) { const k = `${kind}|${id}`; db.set(k, { kind, id, v: (db.get(k)?.v ?? 0) + 1, body, rev: ++rev }); },
    answer(id: string, status: "approved" | "declined", reason: string | null = null) { s.requests = s.requests.map((r) => (r.client_id === id ? { ...r, status, reason, decided_at: "2026-12-23T10:00:00.000Z" } : r)); }
  };
  const a: Account = {
    ...createPracticeAccount(), practice: false,
    pull: (since) => s.down ? Promise.reject(new Error("offline")) : Promise.resolve({ exists: rev > 0, rev, more: false, backed_up_at: null, requests: s.requests, records: [...db.values()].filter((r) => r.rev > since).sort((x, y) => x.rev - y.rev) }),
    push: (changes) => {
      if (changes.length) s.pushes++;
      const results = changes.map((c) => {
        const k = `${c.kind}|${c.id}`;
        if ((db.get(k)?.v ?? 0) !== c.v) return { kind: c.kind, id: c.id, result: "conflict" as const, v: null };
        if (s.locked(c)) return { kind: c.kind, id: c.id, result: "locked" as const, v: null };
        s.write(c.kind, c.id, c.body);
        return { kind: c.kind, id: c.id, result: "saved" as const, v: c.v + 1 };
      });
      return Promise.resolve({ rev, backed_up_at: new Date().toISOString(), results });
    },
    ask: (id, changes, edits, why) => { s.requests.push({ client_id: id, what: changes[0]?.kind === "shop" ? "shop_name" : "ledger", status: "waiting", reason: null, why: why ?? null, created_at: "2026-12-23T09:00:00.000Z", decided_at: null, edits, changes }); return Promise.resolve(); },
    takeBack: (id) => { s.back.push(id); s.requests = s.requests.filter((r) => r.client_id !== id); return Promise.resolve(); }
  };
  return { s, a };
}
const batch = (o: Partial<StockBatch> = {}): StockBatch => ({ id: "b1", slot: "8pm", code: "E5", perNumber: 5, drawDate: "2099-01-01", series: "78G", from: 100, to: 103, qty: 20, sold: [100], ...o });
const bundle = (o: Partial<Bundle> = {}): Bundle => ({ id: "desk-b1", date: "2099-01-01", slot: "8pm", series: "78G", perNumber: 5, from: 100, to: 103, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "credit", unsold: {}, deskId: "b1", addedAt: "2026-12-23T04:00:00.000Z", ...o });
const credit = (o: Partial<CreditEntry> = {}): CreditEntry => ({ id: "c1", kind: "customer", party: "Bimal", date: "2026-12-23", type: "given", amount: 35, addedAt: "2026-12-23T04:00:00.000Z", ...o });
const book = () => shopLedgerStore().get();
const shop = () => premiumStore().get().seller;
function fill() {
  premiumStore().update((p) => ({ ...p, seller: { ...p.seller, name: "Joy Lottery", loc: fromLngLat(89.45, 26.32), batches: [batch()] } }));
  shopLedgerStore().patch((s) => ({ ...s, bundles: [bundle()], credit: [credit()], history: [{ id: "e1", at: "2026-12-23T05:00:00.000Z", item: "desk-b1", label: "78G", field: "Agency", from: "A", to: "Agency One" }] }));
}
/** The phone is lost: a new one, with nothing on it but the sign-in. */
function newPhone() {
  localStorage.clear();
  shopLedgerStore().patch(() => ({ bundles: [], credit: [], history: [], requests: [] }));
  resetPremiumStore(localStorage);
  resetBackup();
  resetSession();
  setSession({ signedIn: true, phone: "+919800000000" });
}
let on: ReturnType<typeof server>;
beforeEach(() => { on = server(); setAccount(on.a); newPhone(); });

describe("online backup", () => {
  test("a new phone gets everything back, and a second round sends nothing", async () => {
    fill();
    await backUpNow();
    const [was, wasShop] = [book(), shop()];
    expect([...on.s.db.keys()].sort()).toEqual(["batch|b1", "bundle|desk-b1", "credit|c1", "edit|e1", "shop|shop"]);
    const n = on.s.pushes;
    await backUpNow();
    expect(on.s.pushes).toBe(n);
    newPhone();
    await backUpNow();
    expect(book()).toEqual(was);
    expect([shop().name, shop().loc, shop().batches]).toEqual([wasShop.name, wasShop.loc, wasShop.batches]);
    expect(on.s.pushes).toBe(n);
  });

  test("changes and removals follow; app data cleared by accident comes back instead of being deleted online", async () => {
    fill();
    await backUpNow();
    shopLedgerStore().updateCredit("c1", (c) => ({ ...c, settled: 20 }));
    await backUpNow();
    expect(on.s.db.get("credit|c1")?.body).toMatchObject({ settled: 20 });
    shopLedgerStore().removeCredit("c1");
    await backUpNow();
    expect(on.s.db.get("credit|c1")?.body).toBeNull();
    shopLedgerStore().patch((s) => ({ ...s, bundles: [], history: [] }));
    premiumStore().update((p) => ({ ...p, seller: { ...p.seller, batches: [] } }));
    await backUpNow();
    expect(on.s.db.get("bundle|desk-b1")?.body).not.toBeNull();
    expect(book().bundles).toHaveLength(1);
    expect(shop().batches).toHaveLength(1);
  });

  test("with no internet nothing is lost, and it goes later", async () => {
    fill();
    on.s.down = true;
    await backUpNow();
    expect(on.s.db.size).toBe(0);
    on.s.down = false;
    await backUpNow();
    expect(on.s.db.size).toBe(5);
  });

  test("another phone's change arrives; when both changed, the online copy counts and this one is put aside", async () => {
    fill();
    await backUpNow();
    on.s.write("credit", "c1", { ...credit(), settled: 10 });
    await backUpNow();
    expect(book().credit[0]?.settled).toBe(10);
    on.s.write("credit", "c1", { ...credit(), settled: 30 });
    shopLedgerStore().updateCredit("c1", (c) => ({ ...c, settled: 20 }));
    await backUpNow();
    expect(book().credit[0]?.settled).toBe(30);
    expect((JSON.parse(localStorage.getItem("dd.backup.v1") ?? "{}") as { kept: unknown[] }).kept).toMatchObject([{ id: "c1", body: { settled: 20 } }]);
  });

  test("the made-up shop is never sent", async () => {
    premiumStore().update((p) => ({ ...p, seller: { ...p.seller, name: "Lucky Centre", batches: [batch({ id: "sample-1" })] } }));
    shopLedgerStore().patch((s) => ({ ...s, bundles: [bundle({ id: "sample-shop-1", deskId: "sample-shop-desk1" }), bundle({ id: "desk-sample-1", deskId: "sample-1" })] }));
    await backUpNow();
    expect(on.s.db.size).toBe(0);
  });

  test("another person's account never mixes with the shop on this phone", async () => {
    fill();
    await backUpNow();
    setAccount(server().a);
    const mine = book();
    setSession({ signedIn: true, phone: "+919811111111" });
    await backUpNow();
    expect(book()).toEqual(mine);
    await switchShop();
    expect(book().bundles).toEqual([]);
    expect(shop().name).toBe("");
  });
});

describe("the lock and the admin", () => {
  test("a change entered late is asked for once; a no puts the online copy back", async () => {
    fill();
    await backUpNow();
    on.s.locked = (c) => c.kind === "bundle" || c.id === "late";
    shopLedgerStore().updateBundle("desk-b1", (b) => ({ ...b, buyPrice: 5 }));
    shopLedgerStore().addCredit(credit({ id: "late", party: "Mina" }));
    await backUpNow();
    await backUpNow();
    expect(on.s.requests).toHaveLength(1);
    expect(on.s.requests[0]?.changes.map((c) => c.id).sort()).toEqual(["desk-b1", "late"]);
    expect(book().bundles[0]?.buyPrice).toBe(5);
    on.s.answer(on.s.requests[0]?.client_id ?? "", "declined", "No receipt");
    await backUpNow();
    expect(book().bundles[0]?.buyPrice).toBe(6);
    expect(book().credit.map((c) => c.id)).toEqual(["c1"]);
  });

  test("a seller's request goes to the admin with the records it would change, and the answer comes back", async () => {
    fill();
    await backUpNow();
    const price = (n: number) => draftOf({ kind: "purchase", bundle: "desk-b1", supplier: "Agency One", buyPrice: n, sellPrice: 7, paid: "credit" }) as Draft;
    askAdmin(price(5.5), "Wrong price");
    const id = book().requests[0]?.id ?? "";
    await backUpNow();
    expect(on.s.requests).toMatchObject([{ client_id: id, why: "Wrong price", changes: [{ kind: "bundle", id: "desk-b1", body: { buyPrice: 5.5 } }] }]);
    expect(book().bundles[0]?.buyPrice).toBe(6);
    on.s.write("bundle", "desk-b1", { ...bundle({ buyPrice: 5.5, paidSoFar: 0 }) });
    on.s.answer(id, "approved");
    await backUpNow();
    expect(book().requests[0]?.status).toBe("approved");
    expect(book().bundles[0]?.buyPrice).toBe(5.5);
    askAdmin(price(4), "");
    const second = book().requests[0]?.id ?? "";
    await backUpNow();
    takeBack(second);
    await backUpNow();
    expect(on.s.back).toEqual([second]);
  });

  test("a new shop name waits for the admin", async () => {
    fill();
    await backUpNow();
    premiumStore().update((p) => ({ ...p, seller: { ...p.seller, nameRequest: { name: "Joy Guru", at: 1766480000000, status: "waiting" } } }));
    await backUpNow();
    expect(on.s.requests).toMatchObject([{ what: "shop_name", changes: [{ body: { name: "Joy Guru" } }] }]);
    expect(on.s.db.get("shop|shop")?.body).toMatchObject({ name: "Joy Lottery" });
    on.s.write("shop", "shop", { ...on.s.db.get("shop|shop")?.body, name: "Joy Guru" });
    on.s.answer(on.s.requests[0]?.client_id ?? "", "approved");
    await backUpNow();
    expect([shop().name, shop().nameRequest]).toEqual(["Joy Guru", null]);
  });

  test("the admin reads the server's difference in plain words, and nothing is left out", () => {
    const d = { kind: "bundle" as const, id: "x", about: { series: "78G", from: 100, to: 103, slot: "8pm", date: "2026-12-22" }, was: { buyPrice: 6, unsold: {}, strange: 1 }, became: { buyPrice: 5.5, unsold: { "00102": 5, "00103": 5 }, strange: 2 } };
    expect(about(d)).toMatch(/^78G 00100–00103 · Dear 8 PM/);
    expect(inWords(d)).toEqual([{ field: "Price per ticket", from: "₹6", to: "₹5.50" }, { field: "Unsold, not returned", from: "None", to: "00102–00103, 5 each" }, { field: "strange", from: "1", to: "2" }]);
    expect(inWords({ ...d, became: null })[0]).toMatchObject({ to: "Removed" });
  });
});

test("the real service is used only with all three addresses; real data without them offers nothing", () => {
  const all = { VITE_CUSTOMER_API_URL: "https://api.example.test", VITE_SUPABASE_URL: "https://auth.example.test", VITE_SUPABASE_PUBLISHABLE_KEY: "k" };
  expect(createAccount(all)?.practice).toBe(false);
  expect(createAccount({ ...all, VITE_CUSTOMER_API_URL: "http://api.example.test" })?.practice).toBe(true);
  expect(createAccount({ VITE_DATA_MODE: "api" })).toBeNull();
});
