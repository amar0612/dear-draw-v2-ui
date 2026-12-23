import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { premiumStore } from "../../premium/store";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

beforeEach(() => {
  localStorage.clear();
  const s = shopLedgerStore();
  s.get().bundles.forEach((b) => s.removeBundle(b.id));
  s.get().credit.forEach((c) => s.removeCredit(c.id));
});

describe("shop ledger", () => {
  it("adds a bundle, marks unsold tickets and keeps customer credit", async () => {
    renderApp("/premium/shop-ledger", createMockClient(), "mock");
    expect(await screen.findByRole("heading", { name: "Shop ledger" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Seller dashboard" })).toHaveTextContent(/Desk.*Tickets.*Ledger/);

    await userEvent.click(screen.getByTestId("sl-add"));
    const sheet = await screen.findByTestId("sl-add-sheet");
    await userEvent.click(within(sheet).getByTestId("sl-f-save"));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("Series looks like 78G");
    await userEvent.type(within(sheet).getByTestId("sl-f-series"), "78g");
    await userEvent.type(within(sheet).getByTestId("sl-f-from"), "54650");
    await userEvent.type(within(sheet).getByTestId("sl-f-to"), "659");
    await userEvent.type(within(sheet).getByTestId("sl-f-buy"), "6");
    await userEvent.type(within(sheet).getByTestId("sl-f-supplier"), "Agency One");
    expect(sheet).toHaveTextContent("10 numbers × 5 of each = 50 tickets");
    await userEvent.click(within(sheet).getByTestId("sl-f-save"));
    expect(shopLedgerStore().get().bundles).toHaveLength(1);

    await userEvent.click((await screen.findAllByRole("button", { name: /78G · 54650–54659/ }))[0] as HTMLElement);
    const detail = await screen.findByTestId("sl-sheet");
    await userEvent.click(within(detail).getByRole("button", { name: "54653" }));
    await userEvent.click(within(detail).getByRole("button", { name: "One more unsold" }));
    await userEvent.click(within(detail).getByRole("button", { name: "One more unsold" }));
    expect(within(detail).getByTestId("sl-stepper")).toHaveTextContent("54653 · 3 of 5 sold");
    expect(shopLedgerStore().get().bundles[0]?.unsold).toEqual({ "54653": 2 });

    // Returning one of the unsold tickets: refunded at the buying price, no longer a loss.
    await userEvent.click(within(detail).getByRole("button", { name: "One more returned" }));
    expect(shopLedgerStore().get().bundles[0]).toMatchObject({ unsold: { "54653": 1 }, returned: { "54653": 1 } });
    expect(within(detail).getByTestId("sl-stepper")).toHaveTextContent("54653 · 3 of 5 sold");
    await userEvent.click(within(detail).getByTestId("sl-return-all"));
    expect(shopLedgerStore().get().bundles[0]).toMatchObject({ unsold: {}, returned: { "54653": 2 } });
    expect(detail).toHaveTextContent("Refund of ₹12 received from Agency One");
    expect(within(detail).getByTestId("sl-refund-received")).not.toBeChecked();
    await userEvent.click(within(detail).getByRole("button", { name: "Close" }));

    const credit = screen.getByTestId("sl-credit");
    await userEvent.type(within(credit).getByTestId("sl-c-party"), "Asha");
    await userEvent.type(within(credit).getByTestId("sl-c-amount"), "350");
    await userEvent.click(within(credit).getByTestId("sl-c-save"));
    expect(within(credit).getByTestId("sl-credit-total")).toHaveTextContent("₹350");
  });

  it("uploads a receipt, shows the checks, fixes a row and adds it only after final confirmation", async () => {
    renderApp("/premium/shop-ledger", createMockClient(), "mock");
    await userEvent.click(await screen.findByTestId("sl-upload"));
    const sheet = await screen.findByTestId("sl-receipt");
    await userEvent.click(within(sheet).getByTestId("sl-rc-sample"));

    const checks = within(sheet).getByTestId("sl-rc-checks");
    expect(checks).toHaveTextContent("All 10 rows found, SN 1 to 10.");
    expect(checks).toHaveTextContent("Total 2,700 tickets matches the receipt.");
    expect(checks).toHaveTextContent("2,700 × ₹6.62 = ₹17,874.00, matches the receipt total.");
    expect(within(sheet).getByTestId("sl-rc-supplier")).toHaveValue("DEMO LOTTERY AGENCY (SYNTHETIC)");
    expect(within(sheet).getAllByTestId("sl-rc-row")).toHaveLength(10);

    // Break a row: the receipt cannot be confirmed until it is fixed.
    await userEvent.click(within(sheet).getByRole("button", { name: /^SN 1: M5, series 31C/ }));
    const series = within(sheet).getByTestId("sl-rc-series");
    await userEvent.clear(series);
    expect(within(sheet).getByTestId("sl-rc-next")).toBeDisabled();
    expect(within(sheet).getByTestId("sl-rc-next")).toHaveTextContent(/Fix 1 problem first/);
    await userEvent.type(series, "31C");
    await userEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(within(sheet).getAllByTestId("sl-rc-row").every((r) => r.className.includes("--ok"))).toBe(true);

    // No selling price is assumed: the seller types it.
    expect(within(sheet).getByTestId("sl-rc-next")).toBeDisabled();
    await userEvent.type(within(sheet).getByTestId("sl-rc-sell"), "7");
    await userEvent.click(within(sheet).getByTestId("sl-rc-next"));
    const confirm = within(sheet).getByTestId("sl-rc-confirm");
    expect(confirm).toHaveTextContent("2,700");
    expect(confirm).toHaveTextContent("₹17,874");
    expect(shopLedgerStore().get().bundles).toHaveLength(0);
    await userEvent.click(within(sheet).getByTestId("sl-rc-save"));

    const saved = shopLedgerStore().get().bundles;
    expect(saved).toHaveLength(10);
    expect(saved.every((b) => b.buyPrice === 6.62 && b.supplier === "DEMO LOTTERY AGENCY (SYNTHETIC)")).toBe(true);
    expect(saved.find((b) => b.series === "88A")).toMatchObject({ slot: "8pm", perNumber: 200 });
    expect(await screen.findByText(/Added 10 bundles, 2,700 tickets/)).toBeInTheDocument();
  });

  it("fills in a demo month, feeds its events and takes it all away again", async () => {
    renderApp("/premium/shop-ledger", createMockClient(), "mock");
    await userEvent.click(await screen.findByTestId("sl-sample"));
    const feed = await screen.findByTestId("sl-feed");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(3);
    await userEvent.click(within(feed).getByRole("button", { name: "Pause and see all" }));
    expect(within(feed).getAllByRole("listitem")).toHaveLength(20);
    expect(screen.getByTestId("sl-coming")).toHaveTextContent("join your profit after the draw");
    expect(shopLedgerStore().get().bundles.length).toBeGreaterThan(80);

    await userEvent.click(screen.getByTestId("sl-sample-clear"));
    expect(shopLedgerStore().get()).toEqual({ bundles: [], credit: [] });
    expect(premiumStore().get().seller.batches).toHaveLength(0);
    expect(screen.queryByTestId("sl-feed")).toBeNull();
  });
});
