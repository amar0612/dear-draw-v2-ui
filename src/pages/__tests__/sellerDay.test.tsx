import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import type { StockBatch } from "../../premium/receipt";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

const TODAY = "2026-12-23";
const NOW = new Date(`${TODAY}T15:00:00+05:30`);
const book = () => shopLedgerStore().get();
const bundle: Bundle = { id: "desk-d1", deskId: "d1", date: TODAY, slot: "1pm", series: "78G", perNumber: 10, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "now", unsold: { "54654": 10 }, addedAt: NOW.toISOString() };
const batch: StockBatch = { id: "d1", slot: "1pm", code: "", perNumber: 10, drawDate: TODAY, series: "78G", from: 54650, to: 54654, qty: 50, sold: [54650, 54651, 54652, 54653], settled: true };
const open = (path: string) => renderApp(path, createMockClient({ latencyMs: 0, now: () => new Date() }), "mock", { clock: () => new Date() });
const sure = async () => { await userEvent.click(await screen.findByTestId("guard-sure")); await userEvent.click(screen.getByTestId("guard-yes")); };
const tab = (name: RegExp | string) => within(screen.getByRole("navigation", { name: "Seller dashboard" })).getByRole("link", { name });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  localStorage.clear();
  resetPremiumStore(localStorage);
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "My Shop", loc: { x: 75, y: 30 }, batches: [batch] } }));
  shopLedgerStore().replaceSample("", { bundles: [bundle], credit: [], history: [], requests: [] });
});
afterEach(() => void vi.useRealTimers());

describe("today's summary", () => {
  it("comes up once after a draw, and marks sold tickets as not returned", async () => {
    open("/premium/tickets");
    const call = await screen.findByTestId("draw-call");
    expect(call).toHaveTextContent("40");
    await userEvent.click(within(call).getByRole("button", { name: "Open today's summary" }));
    expect(await screen.findByTestId("day-sold")).toHaveTextContent("40");
    await userEvent.click(screen.getByRole("button", { name: /^54650, sold/ }));
    await userEvent.click(within(screen.getByTestId("marks-do")).getByRole("button", { name: "Unsold, not returned" }));
    expect(book().bundles[0]?.unsold).toEqual({ "54654": 10 });
    await sure();
    expect(book().bundles[0]?.unsold).toEqual({ "54650": 10, "54654": 10 });
    expect(screen.getByTestId("day-kept")).toHaveTextContent("20");
    await userEvent.click(tab("Tickets"));
    await waitFor(() => expect(screen.queryByTestId("day-kept")).toBeNull());
    expect(screen.queryByTestId("draw-call")).toBeNull();
  });

  it("is empty the next day, and a sheet left open past midnight goes to the admin", async () => {
    const view = open("/premium/today?draw=1pm");
    await userEvent.click(await screen.findByRole("button", { name: /^54651, sold/ }));
    await userEvent.click(within(screen.getByTestId("marks-do")).getByRole("button", { name: "Unsold, returned" }));
    await screen.findByTestId("guard");
    vi.setSystemTime(new Date("2026-12-24T00:00:10+05:30"));
    await sure();
    expect(screen.getByTestId("guard")).toHaveTextContent("Ask the admin to change this?");
    expect(book().bundles[0]?.returned).toBeUndefined();
    view.unmount();
    vi.setSystemTime(new Date("2026-12-24T14:00:00+05:30"));
    open("/premium/today?draw=1pm");
    expect(await screen.findByRole("heading", { name: /No tickets for Dear 1 PM today/i })).toBeInTheDocument();
  });

  it("gives the same figures on every page, and carries a correction to all of them", async () => {
    open("/premium/today?draw=1pm");
    await userEvent.click(await screen.findByRole("button", { name: /^54650, sold/ }));
    await userEvent.click(within(screen.getByTestId("marks-do")).getByRole("button", { name: "Unsold, returned" }));
    await sure();
    const figures = () => ["tickets", "today", "ledger", "credit"].map((x) => screen.getByTestId(`stream-${x}`).textContent);
    await screen.findByTestId("stream");
    const said = figures();
    // 50 bought at ₹6; 30 sold at ₹7 and 10 returned at ₹6.
    expect(said.slice(0, 2)).toEqual(["−₹300", "+₹270"]);
    for (const page of ["Desk", "Tickets", "Prizes", "Credit"]) {
      await userEvent.click(tab(page));
      await waitFor(() => expect(tab(page)).toHaveAttribute("aria-current", "page"));
      await screen.findByTestId("stream");
      expect([page, figures()]).toEqual([page, said]);
    }
    await userEvent.click(tab("Ledger"));
    expect(await screen.findByTestId("stream-ok")).toBeInTheDocument();
    expect(screen.getByTestId("in-hand")).toHaveTextContent("Refunds still to come−₹60");
  });

  it("takes the customer's name on the number card itself", async () => {
    open("/premium/today?draw=1pm");
    await userEvent.click(await screen.findByRole("button", { name: /^54654, unsold/ }));
    await userEvent.type(screen.getByTestId("marks-who"), "Bimal Das");
    await userEvent.click(within(screen.getByTestId("marks-do")).getByRole("button", { name: "Sold" }));
    expect(await screen.findByTestId("guard")).toHaveTextContent("Bimal Das");
    await sure();
    expect(book().bundles[0]?.unsold).toEqual({});
    expect(premiumStore().get().seller.batches[0]?.sales).toMatchObject([{ n: 54654, who: "Bimal Das", price: 7 }]);
    expect(screen.queryByTestId("sale-sheet")).toBeNull();
    // The name shows again on the card, and can be corrected there without touching the count.
    await userEvent.click(screen.getByRole("button", { name: /^54654, 10 sold|^54654, sold/ }));
    expect(screen.getByTestId("marks-who")).toHaveValue("Bimal Das");
    await userEvent.clear(screen.getByTestId("marks-who"));
    await userEvent.type(screen.getByTestId("marks-who"), "Bimal Roy");
    await userEvent.click(within(screen.getByTestId("marks-do")).getByRole("button", { name: "Sold" }));
    await sure();
    expect(premiumStore().get().seller.batches[0]?.sales).toHaveLength(1);
    expect(premiumStore().get().seller.batches[0]?.sales?.[0]?.who).toBe("Bimal Roy");
  });

  it("shows two ribbons at a time and clears one for the day, not from the ledger", async () => {
    const more = [1, 2, 3].map((i) => ({ ...bundle, id: `x${i}`, deskId: `y${i}`, series: `7${i}K`, supplier: `Agency ${i}` }));
    shopLedgerStore().replaceSample("", { bundles: [bundle, ...more], credit: [], history: [], requests: [] });
    const view = open("/premium/today?draw=1pm");
    const feed = await screen.findByTestId("ribbons");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(2);
    await userEvent.click(within(feed).getByRole("button", { name: /^See all/ }));
    const n = within(feed).getAllByRole("listitem").length;
    await userEvent.click(within(feed).getByRole("button", { name: "Clear: Tickets from Agency 2" }));
    await waitFor(() => expect(within(feed).getAllByRole("listitem")).toHaveLength(n - 1));
    expect(book().bundles).toHaveLength(4);
    view.unmount();
    open("/premium/today?draw=1pm");
    await userEvent.click(within(await screen.findByTestId("ribbons")).getByRole("button", { name: /^See all/ }));
    expect(screen.queryByText("Tickets from Agency 2")).toBeNull();
  });

  it("sells on credit with a name, and the credit page settles it", async () => {
    open("/premium/today?draw=1pm");
    await userEvent.click(await screen.findByRole("button", { name: /^54652, sold/ }));
    await userEvent.click(screen.getByRole("button", { name: "Price or credit" }));
    const sheet = await screen.findByTestId("sale-sheet");
    await userEvent.type(within(sheet).getByTestId("ed-who"), "Ravi");
    await userEvent.click(within(sheet).getByRole("button", { name: "On credit" }));
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    await sure();
    expect(book().credit).toMatchObject([{ party: "Ravi", amount: 70 }]);
    await userEvent.click(tab("Credit"));
    const item = await screen.findByTestId("credit-item");
    expect(item).toHaveTextContent("Ravi");
    await userEvent.click(within(item).getByRole("button", { name: "Part paid" }));
    await userEvent.type(within(item).getByTestId("part-amount"), "90{Enter}");
    expect(within(item).getByRole("alert")).toHaveTextContent("up to ₹70");
    await userEvent.clear(within(item).getByTestId("part-amount"));
    await userEvent.type(within(item).getByTestId("part-amount"), "30{Enter}");
    await sure();
    expect(book().credit[0]?.settled).toBe(30);
    expect(screen.getByTestId("credit-in")).toHaveTextContent("₹40");
  });
});

describe("the credit reminder", () => {
  it("marks the tab after a week until that one credit is put off", async () => {
    shopLedgerStore().addCredit({ id: "c1", kind: "customer", party: "Mina", type: "given", date: "2026-12-16", amount: 50, addedAt: "x" });
    open("/premium/credit");
    expect(await screen.findByRole("link", { name: "Credit, 1 to settle" })).toHaveAttribute("data-late");
    await userEvent.click(screen.getByRole("button", { name: "Remind me in 7 days" }));
    expect(await screen.findByRole("link", { name: "Credit" })).not.toHaveAttribute("data-late");
    expect(book().credit[0]?.remindAt).toBe("2026-12-30");
  });
});

describe("prizes by day", () => {
  it("shows all winning numbers of a chosen day, and adds what the shop paid a customer", async () => {
    const api = createMockClient({ latencyMs: 0, now: () => NOW });
    const day = "2026-12-20";
    const { data } = await api.listResults({ from: day, to: day, limit: 100 });
    const won = data.find((r) => r.draw_id.startsWith("nl-dear-1pm"))?.tiers.find((t) => t.id === "third")?.entries[0] ?? "";
    const n = 50000 + Number(won);
    shopLedgerStore().addBundles([{ ...bundle, id: "old", deskId: "none", date: day, from: n, to: n, unsold: {} }]);
    open(`/premium/prizes?day=${day}`);
    const card = await screen.findByTestId("win");
    expect(card).toHaveTextContent("Customer won₹5,000");
    expect(card).toHaveTextContent("Agency owes you₹500");
    await userEvent.click(within(card).getByRole("button", { name: /took the prize money from me/ }));
    await userEvent.click(within(card).getByRole("button", { name: "One ticket fewer" }));
    await userEvent.click(within(card).getByTestId("cash-save"));
    await sure();
    expect(screen.getByTestId("win")).toHaveTextContent("Agency owes you₹5,000");
    expect(await screen.findAllByTestId("gazette")).toHaveLength(3);
    await userEvent.click(screen.getByRole("button", { name: /^(\w+, )?21 Dec|Mon, 21 Dec/ }));
    expect(await screen.findByText("You had no tickets on this day.")).toBeInTheDocument();
  });
});
