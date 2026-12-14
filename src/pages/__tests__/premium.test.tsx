import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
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
        loc: { x: 24, y: 26 },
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
    premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: { x: 24.5, y: 26 } } }));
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
});
