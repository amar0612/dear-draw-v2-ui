import { setAccount } from "../../account/client";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { availableIn, stockSummary } from "../../premium/availability";
import { checkName } from "../../premium/desk/nameChecks";
import { addDays, istDate } from "../../premium/draws";
import type { StockBatch } from "../../premium/receipt";
import { nearestInStock } from "../../premium/sellerFind";
import { giveBack, markLeft, markSold, putOnHold } from "../../premium/stock";
import { DEMO_HOME } from "../../premium/world";
import { goLive } from "../../premium/shopOpen";
import { ownTheme, themeOf } from "../../premium/storefront/themes";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { draftOf } from "../../seller/edits";
import { changedAfterDraw } from "../../seller/domain";
import { openInRow, sellNumbers, undoSale } from "../../seller/sales";
import { settleDraws, syncDesk } from "../../seller/settle";
import { shopLedgerStore } from "../../seller/store";
import { drawInstant } from "../../premium/draws";
import { checkedAt } from "../../test/checkedShop";
import { renderApp } from "../../test/render";

const now = Date.now();
const tomorrow = addDays(istDate(now), 1);
const yesterday = addDays(istDate(now), -1);
const batch = (p: Partial<StockBatch> = {}): StockBatch => ({ id: "b1", slot: "1pm", code: "", perNumber: 5, drawDate: tomorrow, series: "78G", from: 54650, to: 54654, qty: 25, sold: [], ...p });
const stock = () => premiumStore().get().seller.batches;
const ledger = () => shopLedgerStore().get();
const give = (...batches: StockBatch[]) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "My Shop", loc: { x: 75, y: 30 }, sharing: true, batches } }));
const sellRow = (id: string, from: number, to: number) => { const b = stock().find((x) => x.id === id) as StockBatch; sellNumbers(b, openInRow(b, from, to), { who: "", price: 7, credit: false }); };
const open = (path: string, live = false) => renderApp(path, createMockClient(), live ? "api" : "mock");

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
  ledger().bundles.forEach((b) => shopLedgerStore().removeBundle(b.id));
  shopLedgerStore().replaceSample("", { bundles: [], credit: [], history: [], requests: [] });
});

describe("tickets page", () => {
  const openBundle = async () => {
    open("/premium/tickets");
    await userEvent.click(within(await screen.findByTestId("stock-item")).getByRole("button", { name: /54650/ }));
  };

  it("sells with the wide part of a number, and opens hold and credit from the narrow part", async () => {
    give(batch());
    await openBundle();
    const wide = screen.getByRole("button", { name: "54650, sold" });
    await userEvent.click(wide);
    expect(stock()[0]?.sold).toEqual([54650]);
    expect(wide).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(wide);
    expect(stock()[0]?.sold).toEqual([]);

    expect(screen.queryByRole("link", { name: /^On hold/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "More for 54651" }));
    await userEvent.click(screen.getByRole("button", { name: /Keep on hold/ }));
    await userEvent.type(screen.getByTestId("hold-who"), "Asha{Enter}");
    expect(stock()[0]?.holds).toMatchObject([{ n: 54651, who: "Asha" }]);
    expect(await screen.findByRole("link", { name: "On hold, 1 ticket" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "More for 54652" }));
    await userEvent.click(screen.getByRole("button", { name: /Sold, with a name/ }));
    await userEvent.click(screen.getByRole("button", { name: "On credit" }));
    await userEvent.type(screen.getByTestId("sale-who"), "Ravi{Enter}");
    expect(stock()[0]?.sold).toEqual([54652]);
    expect(ledger().credit).toMatchObject([{ kind: "customer", party: "Ravi", type: "given", amount: 35, note: "78G 54652, 5 tickets" }]);
  });

  it("sells a row between two numbers the seller types, with a name", async () => {
    give(batch({ holds: [{ n: 54652, at: now }] }));
    await openBundle();
    await userEvent.click(screen.getByRole("button", { name: "More for 54653" }));
    await userEvent.click(screen.getByRole("button", { name: /Sell a row/ }));
    await userEvent.type(screen.getByTestId("row-last"), "54652");
    await userEvent.click(screen.getByRole("button", { name: "Mark this row sold" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type two numbers between 54650 and 54654");
    await userEvent.clear(screen.getByTestId("row-first"));
    await userEvent.type(screen.getByTestId("row-first"), "54650");
    await userEvent.clear(screen.getByTestId("row-last"));
    await userEvent.type(screen.getByTestId("row-last"), "653");
    await userEvent.type(screen.getByTestId("row-who"), "Mina");
    await userEvent.click(screen.getByRole("button", { name: "Mark 3 numbers sold" }));
    expect(stock()[0]?.sold).toEqual([54650, 54651, 54653]);
    expect(stock()[0]?.sales?.every((x) => x.who === "Mina" && x.price === 7)).toBe(true);
  });

  it("lists holds on their own page, and the icon leaves with the last one", async () => {
    give(batch({ holds: [{ n: 54650, at: now, who: "Asha", price: 8 }, { n: 54651, at: now }] }));
    open("/premium/on-hold");
    expect(await screen.findAllByTestId("held")).toHaveLength(2);
    expect(screen.getAllByTestId("held")[0]).toHaveTextContent("₹405 tickets × ₹8");
    await userEvent.click(screen.getByRole("button", { name: "78G 54650 sold" }));
    expect(stock()[0]?.sales).toMatchObject([{ n: 54650, who: "Asha", price: 8 }]);
    expect(stock()[0]).toMatchObject({ sold: [54650], holds: [{ n: 54651 }] });
    await userEvent.click(screen.getByRole("button", { name: "Take 78G 54651 off hold" }));
    expect(stock()[0]).toMatchObject({ sold: [54650], holds: [] });
    expect(screen.getByTestId("hold-board")).toHaveTextContent("Nothing is on hold now");
    await waitFor(() => expect(screen.queryByRole("link", { name: /^On hold/ })).toBeNull());
  });

  it("takes only the sold-out draw out of stock online, and brings it back", async () => {
    give(batch(), batch({ id: "b2", slot: "8pm" }));
    open("/premium/tickets");
    expect(await screen.findByTestId("draw-status")).toHaveTextContent("Customers can see 5 numbers");
    act(() => sellRow("b1", 54650, 54654));
    expect(screen.getByTestId("draw-status")).toHaveTextContent("Customers now see you as out of stock for this draw");
    await userEvent.click(screen.getByRole("button", { name: /8 ?PM/i }));
    expect(screen.getByTestId("draw-status")).toHaveTextContent("Customers can see 5 numbers");
    await userEvent.click(screen.getByRole("button", { name: /1 ?PM/i }));
    act(() => markLeft("b1", 54650));
    expect(screen.getByTestId("draw-status")).toHaveTextContent("Customers can see 1 number");
  });
});

describe("the ledger follows the desk", () => {
  const buy = { supplier: "Agency One", price: 6.5, paid: "credit" as const };
  it("writes tickets in as they are added, counts returns, and takes off what is removed", () => {
    give(batch({ buy }));
    syncDesk(now);
    syncDesk(now);
    expect(ledger().bundles).toMatchObject([{ deskId: "b1", supplier: "Agency One", buyPrice: 6.5, paid: "credit", unsold: {}, returned: {} }]);
    giveBack("b1", [54653, 54654]);
    syncDesk(now);
    expect(ledger().bundles[0]?.returned).toEqual({ "54653": 5, "54654": 5 });
    expect(availableIn(stock()[0] as StockBatch)).toEqual([54650, 54651, 54652]);
    markLeft("b1", 54654);
    syncDesk(now);
    expect(ledger().bundles[0]?.returned).toEqual({ "54653": 5 });
    give();
    syncDesk(now);
    expect(ledger()).toMatchObject({ bundles: [], history: [{ field: "Stock", to: "Taken off on the Tickets page" }] });
  });

  it("does not call a returned ticket unsold at draw time, and never undoes a correction", () => {
    give(batch({ buy, returned: [54654], sold: [54650] }));
    syncDesk(now);
    draftOf({ kind: "purchase", bundle: (ledger().bundles[0] as Bundle).id, supplier: "Agency Two", buyPrice: 6, sellPrice: 7, paid: "now" })?.apply();
    const later = drawInstant(tomorrow, "1pm") + 60_000;
    settleDraws(later);
    syncDesk(later);
    expect(ledger().bundles).toMatchObject([{ supplier: "Agency Two", buyPrice: 6, returned: { "54654": 5 }, unsold: { "54651": 5, "54652": 5, "54653": 5 } }]);
  });

  it("returns tickets from the Tickets page", async () => {
    give(batch({ sold: [54650] }));
    open("/premium/tickets");
    await userEvent.click(within(await screen.findByTestId("stock-item")).getByRole("button", { name: /54650/ }));
    await userEvent.click(screen.getByRole("button", { name: "More for 54651" }));
    await userEvent.click(screen.getByTestId("give-back"));
    expect(stock()[0]?.returned).toEqual([54651]);
    await userEvent.click(screen.getByTestId("return-left"));
    await userEvent.click(screen.getByRole("button", { name: "Yes, returned" }));
    expect(stock()[0]).toMatchObject({ sold: [54650], returned: [54651, 54652, 54653, 54654] });
  });
});

describe("holds and customers", () => {
  it("hides held numbers without calling them sold, and keeps a hold when a row is sold", () => {
    give(batch());
    putOnHold("b1", 54652, "  Asha ");
    sellRow("b1", 54650, 54653);
    const b = stock()[0] as StockBatch;
    expect(b.sold).toEqual([54650, 54651, 54653]);
    expect(availableIn(b)).toEqual([54654]);
    expect(nearestInStock([b], 54650).map((h) => h.num)).toEqual([54654]);
    const shop = { id: "own", name: "", phone: "", loc: { x: 0, y: 0 }, updatedMinutesAgo: 0, batches: [b] };
    expect(stockSummary(shop, "1pm", tomorrow)).toEqual({ available: 1, soldOut: 3, listed: 5 });
    markSold("b1", 54652);
    expect(stock()[0]?.holds).toEqual([]);
  });
});

describe("who bought", () => {
  it("names the buyer in the ledger, and calls a sale without a name unknown", async () => {
    give(batch({ sold: [54650, 54651, 54652], sales: [{ n: 54650, who: "Asha", at: now, price: 8 }] }));
    open("/premium/shop-ledger/sold?p=all");
    const names = await screen.findAllByTestId("party");
    expect(names.map((x) => x.textContent)).toEqual(["AAsha5 tickets₹40", "?Unknown customer10 tickets₹70"]);
    await userEvent.click(names[1] as HTMLElement);
    expect(await screen.findByTestId("line")).toHaveTextContent("78G 54651–54652");
  });

  it("takes an undone credit sale off the credit book", () => {
    give(batch());
    sellNumbers(stock()[0] as StockBatch, [54650, 54651], { who: "Ravi", price: 7, credit: true });
    expect(ledger().credit).toMatchObject([{ party: "Ravi", amount: 70, note: "78G 54650–54651, 10 tickets" }]);
    undoSale("b1", 54650);
    expect(ledger().credit).toMatchObject([{ amount: 35, note: "78G 54651, 5 tickets" }]);
    undoSale("b1", 54651);
    expect(ledger().credit).toEqual([]);
    expect(stock()[0]).toMatchObject({ sold: [], sales: [] });
  });
});

describe("opening the shop", () => {
  it("opens only with Go live, and closes when the app is closed or loaded again", async () => {
    give(batch());
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: false } }));
    open("/premium/seller");
    await userEvent.click(await screen.findByRole("button", { name: "Go live" }));
    expect(premiumStore().get().seller.sharing).toBe(true);
    expect(JSON.parse(localStorage.getItem("dd.premium.v1") ?? "{}").seller.sharing).toBe(true);
    // Killed without warning: the next start is closed.
    resetPremiumStore(localStorage);
    expect(premiumStore().get().seller).toMatchObject({ sharing: false, name: "My Shop" });
  });

  it("closes on any page when the app is left or the internet drops", async () => {
    give(batch());
    open("/premium/tickets");
    await screen.findByTestId("draw-status");
    // Let the page finish starting: on a busy machine it shows before it is listening.
    await act(async () => undefined);
    act(() => goLive());
    act(() => void window.dispatchEvent(new Event("pagehide")));
    expect(premiumStore().get().seller.sharing).toBe(false);
    act(() => goLive());
    act(() => void window.dispatchEvent(new Event("offline")));
    expect(premiumStore().get().seller).toMatchObject({ sharing: false, closedNote: expect.stringContaining("internet dropped") });
  });

  it("puts any look on the shop, and customers who open it on the map see that look", async () => {
    give(batch());
    act(() => premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: DEMO_HOME }, seller: { ...s.seller, loc: DEMO_HOME, check: checkedAt(DEMO_HOME), sharing: false } })));
    open("/premium/seller");
    await userEvent.click(await screen.findByTestId("open-themes"));
    const sheet = await screen.findByTestId("theme-sheet");
    expect(within(sheet).queryByRole("button", { name: /Buy/ })).toBeNull();
    for (const [name, id, before] of [["Diwali", "diwali", "Basic"], ["Christmas", "christmas", "Diwali"], ["Royal palace", "palace", "Christmas"], ["Neon night", "neon", "Royal palace"]]) {
      // Looking changes nothing. Only the button puts it on the shop.
      await userEvent.click(within(sheet).getByRole("button", { name: new RegExp(`^${name}`) }));
      expect(within(sheet).getByRole("status")).toHaveTextContent(`${name}Not on your shop yet. Customers see ${before}.`);
      expect(ownTheme(premiumStore().get().seller.theme).id).not.toBe(id);
      await userEvent.click(within(sheet).getByTestId("use-theme"));
      expect(premiumStore().get().seller.theme).toBe(id);
      expect(within(sheet).getByRole("status")).toHaveTextContent("Done. Customers see this when they open your shop.");
    }
    expect(within(sheet).queryByRole("link", { name: "See it as a customer" })).toBeNull();
    act(() => goLive());
    await userEvent.click(within(sheet).getByRole("link", { name: "See it as a customer" }));
    const shop = await screen.findByTestId("shop-sheet", {}, { timeout: 6000 });
    expect(shop.querySelector(".sf")).toHaveAttribute("data-theme", "neon");
    expect(themeOf("something-unknown").id).toBe("basic");
  });
});

describe("draw time", () => {
  const old = (p: Partial<StockBatch> = {}) => batch({ drawDate: yesterday, sold: [54650, 54651, 54652], holds: [{ n: 54653, at: now }], ...p });
  const twin = (p: Partial<Bundle> = {}): Bundle => ({ id: "r1", date: yesterday, slot: "1pm", series: "78G", perNumber: 5, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency", paid: "now", unsold: {}, addedAt: "x", ...p });

  it("writes held and unsold tickets to the ledger once, as unsold", () => {
    give(old(), batch({ id: "next", holds: [{ n: 54650, at: now }] }));
    settleDraws(now);
    settleDraws(now);
    expect(ledger().bundles).toHaveLength(1);
    const b = ledger().bundles[0] as Bundle;
    expect(b).toMatchObject({ deskId: "b1", unsold: { "54653": 5, "54654": 5 } });
    expect(changedAfterDraw(b, (x) => drawInstant(x.date, x.slot))).toBe(false);
    expect(stock()[0]).toMatchObject({ settled: true, holds: [], lapsed: 1 });
    // The coming draw keeps its hold.
    expect(stock()[1]?.holds).toHaveLength(1);
    // Nothing on a finished draw can be changed any more.
    markSold("b1", 54653);
    expect(stock()[0]?.sold).toHaveLength(3);
  });

  it("uses the bundle already read from the receipt and never replaces the seller's own counts", () => {
    shopLedgerStore().addBundles([twin({ unsold: { "54654": 2 } })]);
    give(old());
    settleDraws(now);
    expect(ledger().bundles).toHaveLength(1);
    expect(ledger().bundles[0]).toMatchObject({ buyPrice: 6, unsold: { "54653": 5, "54654": 2 } });
  });

  it("does not guess that a receipt went unsold when no sale was marked on the desk", () => {
    shopLedgerStore().addBundles([twin({ returned: { "54653": 4 } })]);
    give(old({ sold: [] }));
    settleDraws(now);
    expect(ledger().bundles[0]?.unsold).toEqual({ "54653": 1 });
  });

  it("shows the unsold tickets when the seller opens the ledger", async () => {
    give(old());
    open("/premium/shop-ledger");
    expect(await screen.findByTestId("sl-price")).toHaveTextContent("no buying price yet");
    await userEvent.click(within(screen.getByRole("navigation", { name: "Ledger desks" })).getByRole("link", { name: "Sold" }));
    await userEvent.click(await screen.findByRole("button", { name: "90 days" }));
    await userEvent.click(screen.getByRole("button", { name: "Not returned" }));
    expect(screen.getByTestId("line")).toHaveTextContent("78G 54653–54654");
  });
});

describe("admin office", () => {
  it("points out a name that is taken, has a phone number or claims to be official", () => {
    const shops = [{ name: "Lucky Centre", loc: { x: 1, y: 1 } }];
    expect(checkName("lucky centre!", { x: 4, y: 1 }, shops).map((c) => c.ok)).toEqual([false, true, true]);
    expect(checkName("Official 9800000000", null, shops).map((c) => c.ok)).toEqual([true, false, false]);
  });

  it("stays shut while the secure sign-in has no address", async () => {
    setAccount(null);
    open("/premium/admin", true);
    expect(await screen.findByText(/needs a secure admin sign-in/)).toBeInTheDocument();
    setAccount(undefined);
    expect(screen.queryByTestId("name-request")).toBeNull();
  });
});
