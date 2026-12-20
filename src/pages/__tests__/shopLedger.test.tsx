import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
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
    expect(screen.getByRole("navigation", { name: "Seller dashboard" })).toHaveTextContent("Shop ledger");

    await userEvent.click(screen.getByTestId("sl-add"));
    const sheet = await screen.findByTestId("sl-add-sheet");
    await userEvent.click(within(sheet).getByTestId("sl-f-save"));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("Series looks like 78G");
    await userEvent.type(within(sheet).getByTestId("sl-f-series"), "78g");
    await userEvent.type(within(sheet).getByTestId("sl-f-from"), "54650");
    await userEvent.type(within(sheet).getByTestId("sl-f-to"), "659");
    await userEvent.type(within(sheet).getByTestId("sl-f-buy"), "6");
    await userEvent.type(within(sheet).getByTestId("sl-f-supplier"), "Agency One");
    expect(sheet).toHaveTextContent("10 numbers × 5 series = 50 tickets");
    await userEvent.click(within(sheet).getByTestId("sl-f-save"));
    expect(shopLedgerStore().get().bundles).toHaveLength(1);

    await userEvent.click((await screen.findAllByRole("button", { name: /78G · 54650–54659/ }))[0] as HTMLElement);
    const detail = await screen.findByTestId("sl-sheet");
    await userEvent.click(within(detail).getByRole("button", { name: "54653" }));
    await userEvent.click(within(detail).getByRole("button", { name: "One more unsold" }));
    await userEvent.click(within(detail).getByRole("button", { name: "One more unsold" }));
    expect(within(detail).getByTestId("sl-stepper")).toHaveTextContent("2 of 5 unsold");
    expect(shopLedgerStore().get().bundles[0]?.unsold).toEqual({ "54653": 2 });
    await userEvent.click(within(detail).getByRole("button", { name: "Close" }));

    const credit = screen.getByTestId("sl-credit");
    await userEvent.type(within(credit).getByTestId("sl-c-party"), "Asha");
    await userEvent.type(within(credit).getByTestId("sl-c-amount"), "350");
    await userEvent.click(within(credit).getByTestId("sl-c-save"));
    expect(within(credit).getByTestId("sl-credit-total")).toHaveTextContent("₹350");
  });
});
