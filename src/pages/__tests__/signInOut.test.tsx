import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { markDrawSeen, endGreeting } from "../../premium/desk/drawSeen";
import type { StockBatch } from "../../premium/receipt";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { draftOf } from "../../seller/edits";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

const TODAY = "2026-12-23";
const book = () => shopLedgerStore().get();
const seller = () => premiumStore().get().seller;
const bundle: Bundle = { id: "desk-d1", deskId: "d1", date: TODAY, slot: "1pm", series: "78G", perNumber: 10, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "now", unsold: { "54654": 10 }, addedAt: `${TODAY}T04:00:00.000Z` };
const batch: StockBatch = { id: "d1", slot: "1pm", code: "", perNumber: 10, drawDate: TODAY, series: "78G", from: 54650, to: 54654, qty: 50, sold: [54650, 54651, 54652, 54653], settled: true };
const open = (path: string) => renderApp(path, createMockClient({ latencyMs: 0, now: () => new Date() }), "mock", { clock: () => new Date() });
const signedIn = (hasOpened: boolean) => premiumStore().update((s) => ({ ...s, role: "seller", seller: { ...s.seller, name: "My Shop", loc: { x: 75, y: 30 }, hasOpened, batches: [batch] } }));
const topHome = () => within(screen.getByRole("navigation", { name: "Seller" })).getByRole("link", { name: "Home" });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T15:00:00+05:30`) });
  localStorage.clear();
  resetPremiumStore(localStorage);
  endGreeting();
  shopLedgerStore().replaceSample("", { bundles: [bundle], credit: [], history: [], requests: [] });
});
afterEach(() => void vi.useRealTimers());

describe("leaving the dashboard", () => {
  it("asks before Home or Back signs a seller out, and closes the shop only on yes", async () => {
    signedIn(true);
    markDrawSeen(`${TODAY}|1pm`);
    const { router } = open("/premium/seller");
    await screen.findByTestId("shop-status");
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: true } }));
    await userEvent.click(topHome());
    await userEvent.click(within(await screen.findByTestId("sign-out")).getByTestId("stay"));
    expect(router.state.location.pathname).toBe("/premium/seller");
    expect([premiumStore().get().role, seller().sharing]).toEqual(["seller", true]);
    await userEvent.click(topHome());
    await userEvent.click(await screen.findByTestId("sign-out-yes"));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect([premiumStore().get().role, seller().sharing]).toEqual([null, false]);
  });

  it("asks on the phone's Back, but not when moving between the seller's own pages or to a result", async () => {
    signedIn(true);
    markDrawSeen(`${TODAY}|1pm`);
    const { router } = open("/premium");
    await act(() => router.navigate("/premium/seller"));
    await act(() => router.navigate("/premium/tickets"));
    await act(() => router.navigate("/history"));
    expect(screen.queryByTestId("sign-out")).toBeNull();
    await act(() => router.navigate(-2));
    expect(router.state.location.pathname).toBe("/premium/seller");
    await act(() => router.navigate(-1));
    expect(await screen.findByTestId("sign-out")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/premium/seller");
  });
});

describe("signing in", () => {
  it("brings the last summary back every time, then offers to open the shop", async () => {
    signedIn(true);
    markDrawSeen(`${TODAY}|1pm`);
    premiumStore().update((s) => ({ ...s, role: null }));
    open("/premium");
    await userEvent.click(await screen.findByTestId("role-seller"));
    await userEvent.type(await screen.findByTestId("login-user"), "9800000000");
    await userEvent.type(screen.getByTestId("login-pass"), "lucky1");
    await userEvent.click(screen.getByTestId("login-submit"));
    const call = await screen.findByTestId("draw-call", {}, { timeout: 6000 });
    expect(screen.queryByTestId("setup")).toBeNull();
    await userEvent.click(within(call).getByRole("button", { name: "Close" }));
    await userEvent.click(within(await screen.findByTestId("setup")).getByRole("button", { name: "Not now" }));
    expect(screen.queryByTestId("setup")).toBeNull();
  }, 12000);

  it("keeps the four steps up until the shop has opened once", async () => {
    signedIn(false);
    markDrawSeen(`${TODAY}|1pm`);
    open("/premium/seller");
    const setup = await screen.findByTestId("setup");
    expect(within(setup).queryByRole("button", { name: "Close" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByTestId("setup")).toBeInTheDocument();
  });
});

describe("customer names and the ₹7 price", () => {
  it("puts a name on a winning ticket, and keeps what it was", () => {
    const d = draftOf({ kind: "winner", bundle: "desk-d1", num: "54650", who: " Bimal  Das " });
    expect(d?.edits[0]).toMatchObject({ field: "54650, customer", from: "Unknown customer", to: "Bimal Das" });
    d?.apply();
    expect(book().bundles[0]?.winners).toEqual({ "54650": "Bimal Das" });
    expect(book().history).toHaveLength(1);
    // An unsold number has no customer.
    expect(draftOf({ kind: "winner", bundle: "desk-d1", num: "54654", who: "Bimal" })).toBeNull();
  });

  it("renames a credit together with the sales behind it", () => {
    shopLedgerStore().patch((s) => ({ ...s, credit: [{ id: "c1", kind: "customer", party: "Rvi", date: TODAY, type: "given", amount: 70, addedAt: `${TODAY}T05:00:00.000Z` }] }));
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [{ ...batch, sales: [{ n: 54650, at: 0, who: "Rvi", price: 7, credit: "c1" }, { n: 54651, at: 0, who: "Rvi", price: 7 }] }] } }));
    draftOf({ kind: "party", credit: "c1", who: "Ravi" })?.apply();
    expect(book().credit[0]?.party).toBe("Ravi");
    expect(seller().batches[0]?.sales?.map((s) => s.who)).toEqual(["Ravi", "Rvi"]);
  });

  it("sells at ₹7 when the price is left empty", async () => {
    signedIn(true);
    markDrawSeen(`${TODAY}|1pm`);
    open("/premium/today?draw=1pm");
    await userEvent.click(await screen.findByRole("button", { name: /^54652, sold/ }));
    await userEvent.click(screen.getByRole("button", { name: "Price or credit" }));
    const sheet = await screen.findByTestId("sale-sheet");
    await userEvent.type(within(sheet).getByTestId("ed-who"), "Ravi");
    await userEvent.clear(within(sheet).getByTestId("ed-price"));
    expect(sheet).toHaveTextContent("10 tickets × ₹7 = ₹70");
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    await userEvent.click(await screen.findByTestId("guard-sure"));
    await userEvent.click(screen.getByTestId("guard-yes"));
    expect(seller().batches[0]?.sales).toMatchObject([{ n: 54652, who: "Ravi", price: 7 }]);
  });
});

describe("closing the app", () => {
  afterEach(() => vi.restoreAllMocks());
  const openedBy = (type: string) => vi.spyOn(performance, "getEntriesByType").mockReturnValue([{ type }] as unknown as PerformanceEntryList);

  it("signs out, but a refresh does not", () => {
    signedIn(true);
    openedBy("reload");
    resetPremiumStore(localStorage);
    expect(premiumStore().get().role).toBe("seller");
    openedBy("navigate");
    resetPremiumStore(localStorage);
    expect([premiumStore().get().role, seller().name]).toEqual([null, "My Shop"]);
  });
});
