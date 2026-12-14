import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import { drawOf, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const api = () => stubApi({ draw: drawOf("pending"), result: null });

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
});

describe("premium demo", () => {
  it("signs in as a seller, reads the sample receipt, and lists the stock", async () => {
    renderApp("/premium", api(), "mock");
    await userEvent.click(await screen.findByTestId("role-seller"));
    await userEvent.click(await screen.findByTestId("sample-receipt"));
    const review = await screen.findByTestId("receipt-review");
    expect(within(review).getAllByTestId("review-row")).toHaveLength(10);
    await userEvent.click(within(review).getByTestId("review-save"));
    expect(premiumStore().get().seller.batches).toHaveLength(10);
    expect(premiumStore().get().role).toBe("seller");
    expect(screen.getAllByTestId("stock-item").length).toBeGreaterThan(0);
    expect(screen.getByText(/made up/)).toBeInTheDocument();
  });

  it("shows nearby shops after location is on, and finds the seller's own number", async () => {
    premiumStore().update((s) => ({
      ...s,
      seller: {
        ...s.seller,
        name: "Test Shop",
        loc: { x: 75.2, y: 30.6 },
        batches: (["1pm", "6pm", "8pm"] as const).flatMap((slot) =>
          ["2026-12-14", "2026-12-15", new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10), new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10)].map((d, i) => ({ id: `t-${slot}-${i}`, slot, code: "M5", perNumber: 5, drawDate: d, series: "11Q", from: 99901, to: 99950, qty: 250, sold: [] }))
        )
      }
    }));
    renderApp("/premium/explore", api(), "mock");
    await userEvent.click(within(await screen.findByTestId("locate-card")).getByRole("button", { name: "Turn on location" }));
    expect(await screen.findByText("Shops you can see")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("find-input"), "99920");
    const res = await screen.findByTestId("find-results");
    await waitFor(() => expect(res).toHaveTextContent(/available at/));
    expect(within(res).getAllByRole("button", { name: /Test Shop/ }).length).toBeGreaterThan(0);
  });

  it("unlocks a zone and a state pass without any payment", async () => {
    premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: { x: 74.7, y: 30.3 } } }));
    renderApp("/premium/explore", api(), "mock");
    await userEvent.click(await screen.findByRole("button", { name: /State pass/ }));
    const sheet = await screen.findByTestId("pass-sheet");
    expect(sheet).toHaveTextContent(/No payment is taken/);
    expect(sheet).toHaveTextContent(/₹199 for 1 month/);
    await userEvent.click(within(sheet).getByRole("button", { name: /Start pass/ }));
    const until = premiumStore().get().customer.passUntil ?? 0;
    expect(Math.round((until - Date.now()) / 86400_000)).toBe(30);
    expect(await screen.findByText(/State pass active/)).toBeInTheDocument();
  });

  it("finds a number the customer asks for and marks it sold, with a vibration", async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const future = new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10);
    premiumStore().update((s) => ({
      ...s,
      role: "seller",
      seller: { ...s.seller, name: "Test Shop", batches: [{ id: "v1", slot: "8pm", code: "E5", perNumber: 5, drawDate: future, series: "78G", from: 54650, to: 54699, qty: 250, sold: [] }] }
    }));
    renderApp("/premium/seller", api(), "mock");
    await userEvent.type(await screen.findByTestId("voice-input"), "five four six six zero");
    const hit = await screen.findByTestId("voice-hit");
    expect(hit).toHaveTextContent(/In stock · 5 series/);
    await userEvent.click(within(hit).getByTestId("mark-sold"));
    expect(vibrate).toHaveBeenCalled();
    expect(premiumStore().get().seller.batches[0]?.sold).toEqual([54660]);
    expect(premiumStore().get().seller.updatedAt).toBeGreaterThan(0);
    expect(await within(hit).findByText("Marked sold")).toBeInTheDocument();
    await userEvent.clear(screen.getByTestId("voice-input"));
    await userEvent.type(screen.getByTestId("voice-input"), "54750");
    expect(await screen.findByTestId("voice-none")).toHaveTextContent(/54750 is not in your stock/);
  });

  it("lets the seller go offline or mark the shop out of stock", async () => {
    const future = new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10);
    premiumStore().update((s) => ({
      ...s,
      role: "seller",
      seller: { ...s.seller, name: "Test Shop", loc: { x: 75, y: 30.5 }, batches: [{ id: "o1", slot: "8pm", code: "E5", perNumber: 5, drawDate: future, series: "78G", from: 54650, to: 54651, qty: 10, sold: [] }] }
    }));
    renderApp("/premium/seller", api(), "mock");
    const status = await screen.findByTestId("shop-status");
    expect(status).toHaveTextContent(/Live · customers nearby can see you/);
    await userEvent.click(within(status).getByRole("button", { name: "Out of stock" }));
    expect(premiumStore().get().seller.outOfStock).toBe(true);
    expect(status).toHaveTextContent(/Live · out of stock/);
    await userEvent.click(within(status).getByRole("button", { name: "Go offline" }));
    expect(premiumStore().get().seller.sharing).toBe(false);
    expect(status).toHaveTextContent(/Offline · hidden from customers/);
  });

  it("clears saved positions from an earlier demo map", () => {
    localStorage.setItem("dd.premium.v1", JSON.stringify({ version: 1, role: "customer", area: "cb", seller: { name: "A", phone: "", loc: { x: 1, y: 1 }, sharing: true, batches: [] }, customer: { home: { x: 2, y: 2 }, unlocked: {}, passUntil: null } }));
    resetPremiumStore(localStorage);
    const s = premiumStore().get();
    expect(s.seller.loc).toBeNull();
    expect(s.customer.home).toBeNull();
    expect(s.seller.name).toBe("A");
  });

  it("hides shop phone numbers and calls through the app", async () => {
    premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: { x: 74.7, y: 30.3 } } }));
    renderApp("/premium/explore", api(), "mock");
    const rows = await screen.findAllByRole("button", { name: /numbers available/ });
    const first = rows[0];
    if (!first) throw new Error("no shops");
    await userEvent.click(first);
    const sheet = await screen.findByTestId("shop-sheet");
    expect(sheet).toHaveTextContent(/Phone number kept private/);
    expect(sheet).not.toHaveTextContent(/Demo 00000/);
    await userEvent.click(within(sheet).getByTestId("call-back"));
    expect(premiumStore().get().calls).toHaveLength(1);
    await userEvent.click(within(sheet).getByTestId("call-shop"));
    expect(await screen.findByTestId("call-screen")).toHaveTextContent(/no real call is made/);
  });
});
