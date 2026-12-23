import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { availableIn, stockSummary } from "../../premium/availability";
import { checkName } from "../../premium/desk/nameChecks";
import { addDays, istDate } from "../../premium/draws";
import type { StockBatch } from "../../premium/receipt";
import { nearestInStock } from "../../premium/sellerFind";
import { markLeft, markSold, putOnHold, sellRow } from "../../premium/stock";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { changedAfterDraw } from "../../seller/domain";
import { settleDraws } from "../../seller/settle";
import { shopLedgerStore } from "../../seller/store";
import { drawInstant } from "../../premium/draws";
import { renderApp } from "../../test/render";

const now = Date.now();
const tomorrow = addDays(istDate(now), 1);
const yesterday = addDays(istDate(now), -1);
const batch = (p: Partial<StockBatch> = {}): StockBatch => ({ id: "b1", slot: "1pm", code: "", perNumber: 5, drawDate: tomorrow, series: "78G", from: 54650, to: 54654, qty: 25, sold: [], ...p });
const stock = () => premiumStore().get().seller.batches;
const ledger = () => shopLedgerStore().get();
const give = (...batches: StockBatch[]) => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "My Shop", loc: { x: 75, y: 30 }, sharing: true, batches } }));
const open = (path: string, live = false) => renderApp(path, createMockClient(), live ? "api" : "mock");

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
  ledger().bundles.forEach((b) => shopLedgerStore().removeBundle(b.id));
  ledger().credit.forEach((c) => shopLedgerStore().removeCredit(c.id));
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
    await userEvent.click(screen.getByRole("button", { name: /Sold on credit/ }));
    await userEvent.type(screen.getByTestId("credit-who"), "Ravi{Enter}");
    expect(stock()[0]?.sold).toEqual([54652]);
    expect(ledger().credit).toMatchObject([{ kind: "customer", party: "Ravi", type: "given", note: "78G 54652, 5 tickets" }]);
  });

  it("lists holds on their own page, and the icon leaves with the last one", async () => {
    give(batch({ holds: [{ n: 54650, at: now, who: "Asha" }, { n: 54651, at: now }] }));
    open("/premium/on-hold");
    expect(await screen.findAllByTestId("held")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "78G 54650 sold" }));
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
    await userEvent.click(screen.getByRole("button", { name: "Previous day" }));
    expect((await screen.findAllByTestId("sl-bundle"))[0]).toHaveAccessibleName(/25 tickets, 15 sold, 0 returned, 10 unsold/);
  });
});

describe("admin office", () => {
  it("points out a name that is taken, has a phone number or claims to be official", () => {
    const shops = [{ name: "Lucky Centre", loc: { x: 1, y: 1 } }];
    expect(checkName("lucky centre!", { x: 4, y: 1 }, shops).map((c) => c.ok)).toEqual([false, true, true]);
    expect(checkName("Official 9800000000", null, shops).map((c) => c.ok)).toEqual([true, false, false]);
  });

  it("stays shut outside the demo", async () => {
    open("/premium/admin", true);
    expect(await screen.findByText(/needs a secure admin sign-in/)).toBeInTheDocument();
    expect(screen.queryByTestId("name-request")).toBeNull();
  });
});
