import { enter } from "../../premium/admin/office";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import { renderApp } from "../../test/render";

const seller = () => premiumStore().get().seller;
beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
});
const open = (path = "/premium/seller", live = false) => renderApp(path, createMockClient(), live ? "api" : "mock");

describe("adding tickets", () => {
  it("opens from the welcome step and adds one ticket from the two parts printed on it", async () => {
    open();
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "My Shop", loc: { x: 75, y: 30 } } }));
    await userEvent.click(within(await screen.findByTestId("setup")).getByRole("button", { name: "Add tickets" }));
    const sheet = await screen.findByTestId("add-tickets");
    await userEvent.click(within(sheet).getByRole("tab", { name: "Type it in" }));
    await userEvent.type(within(sheet).getByTestId("one-series"), "78g");
    expect(within(sheet).getByTestId("one-number")).toHaveFocus();
    await userEvent.keyboard("54650{Enter}");
    expect(seller().batches).toMatchObject([{ series: "78G", from: 54650, to: 54650, perNumber: 1, qty: 1 }]);
    expect(sheet).toHaveTextContent("78G 54650 added");
    // The series stays, so the next ticket needs only its number. The same ticket is not added twice.
    await userEvent.keyboard("54650{Enter}");
    expect(within(sheet).getByRole("alert")).toHaveTextContent("78G 54650 is already in your stock");
    expect(seller().batches).toHaveLength(1);
    await userEvent.clear(within(sheet).getByTestId("one-number"));
    await userEvent.keyboard("54651{Enter}");
    await userEvent.click(within(sheet).getByRole("button", { name: "Undo" }));
    expect(seller().batches.map((b) => b.from)).toEqual([54650]);
  });

  it("says what is missing, and takes a pasted ticket and a row of numbers", async () => {
    open("/premium/seller?do=add");
    const sheet = await screen.findByTestId("add-tickets");
    await userEvent.click(within(sheet).getByRole("tab", { name: "Type it in" }));
    await userEvent.click(within(sheet).getByTestId("one-add"));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("like 78G");
    await userEvent.type(within(sheet).getByTestId("buy-price"), "6.5");
    await userEvent.click(within(sheet).getByRole("button", { name: "On credit" }));
    expect(within(sheet).getByTestId("buybox")).toHaveTextContent("Type the agency's name");
    await userEvent.type(within(sheet).getByTestId("buy-agency"), "Agency One");
    await userEvent.click(within(sheet).getByTestId("one-series"));
    await userEvent.paste("78G 54650");
    await userEvent.click(within(sheet).getByRole("button", { name: "Add a row of numbers" }));
    await userEvent.type(within(sheet).getByTestId("one-last"), "699");
    await userEvent.click(within(sheet).getByRole("button", { name: "5" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Add 50 numbers" }));
    expect(seller().batches).toMatchObject([{ from: 54650, to: 54699, perNumber: 5, qty: 250, buy: { supplier: "Agency One", price: 6.5, paid: "credit" } }]);
  });

  it("does not lose rows read from a receipt to a stray tap", async () => {
    open("/premium/seller?do=add");
    const sheet = await screen.findByTestId("add-tickets");
    await userEvent.click(within(sheet).getByTestId("sample-receipt"));
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    expect(sheet).toHaveTextContent("not saved yet");
    await userEvent.click(within(sheet).getByRole("button", { name: "Keep checking" }));
    // The rows are held against the totals on the paper before anything is saved.
    const tally = within(sheet).getByTestId("receipt-total");
    expect(tally).toHaveTextContent("The rows add up to the paper.");
    await userEvent.clear(within(tally).getByTestId("paper-tickets"));
    await userEvent.type(within(tally).getByTestId("paper-tickets"), "2800");
    expect(tally).toHaveTextContent("100 tickets missing from the rows");
    expect(within(sheet).getByTestId("review-save")).toBeDisabled();
    await userEvent.click(within(tally).getByTestId("tally-accept"));
    await userEvent.click(within(sheet).getByTestId("review-save"));
    expect(seller().batches).toHaveLength(10);
    // The agency and price printed on the receipt go to the ledger with the tickets.
    expect(seller().batches.every((b) => b.buy?.supplier === "DEMO LOTTERY AGENCY (SYNTHETIC)" && b.buy.price === 6.62)).toBe(true);
  });
});

describe("shop name", () => {
  const ask = async (name: string) => {
    await userEvent.click((await screen.findAllByTestId("rename"))[0] as HTMLElement);
    await userEvent.type(await screen.findByTestId("shop-name"), name);
    await userEvent.click(screen.getByRole("button", { name: "Ask the admin" }));
  };

  it("is free the first time, then changes only when the admin approves", async () => {
    open();
    await userEvent.click(within(await screen.findByTestId("setup")).getByRole("button", { name: "Type the name" }));
    await userEvent.type(screen.getByTestId("shop-name"), "Lucky  Centr{Enter}");
    expect(seller().name).toBe("Lucky Centr");
    await ask("Lucky Centre");
    expect(seller().name).toBe("Lucky Centr");
    expect(screen.getByTestId("shop-status")).toHaveTextContent("“Lucky Centre” is waiting for the admin");
    expect(screen.queryByRole("link", { name: /admin/i })).toBeNull();
    cleanup();
    act(() => void enter("a1"));
    open("/settings/administration");
    const mine = async () => within((await screen.findAllByTestId("name-request"))[0] as HTMLElement);
    const file = async () => { await userEvent.click((await mine()).getByTestId("open-case")); return within(await screen.findByTestId("case-file")); };
    let card = await file();
    expect(screen.getByTestId("ofc-wait")).toHaveTextContent("4");
    await userEvent.click(card.getByRole("button", { name: "Decline" }));
    await userEvent.click(card.getByRole("button", { name: "Please call us first" }));
    await userEvent.click(card.getByRole("button", { name: "Decline" }));
    expect(seller()).toMatchObject({ name: "Lucky Centr", nameRequest: { status: "declined", reason: "Please call us first" } });
    cleanup();
    open();
    expect(await screen.findByTestId("shop-status")).toHaveTextContent("declined “Lucky Centre”: Please call us first");
    await userEvent.click((await screen.findAllByTestId("rename"))[0] as HTMLElement);
    await userEvent.type(await screen.findByTestId("shop-name"), "Lucky Centre{Enter}");
    cleanup();
    open("/settings/administration");
    card = await file();
    for (const b of card.getAllByRole("button", { name: "Yes" })) await userEvent.click(b);
    await userEvent.click(card.getByRole("button", { name: "Approve" }));
    expect(seller()).toMatchObject({ name: "Lucky Centre", nameRequest: null });
  });

  it("never offers the practice admin screen outside the demo", async () => {
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "Old Name" } }));
    open("/premium/seller", true);
    await ask("New Name");
    expect(screen.getByTestId("name-sheet")).toHaveTextContent("Waiting for the admin");
    expect(screen.queryByRole("link", { name: "Open the admin screen" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Cancel my request" }));
    expect(seller()).toMatchObject({ name: "Old Name", nameRequest: null });
  });
});

describe("seller header", () => {
  it("keeps the way home and shows seller buttons that fit the page", async () => {
    open();
    const bar = await screen.findByRole("navigation", { name: "Seller" });
    expect(within(bar).getAllByRole("link").map((l) => l.textContent)).toEqual(["Home", "Tickets", "Add", "Chat", "Ledger"]);
    expect(screen.queryByTestId("top-menu")).toBeNull();
    await userEvent.click(within(bar).getByRole("link", { name: "Add tickets" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("add-tickets")).toBeNull());
    // The same button works a second time.
    await userEvent.click(within(bar).getByRole("link", { name: "Add tickets" }));
    expect(await screen.findByTestId("add-tickets")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(bar).getByRole("link", { name: "Messages" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Messages" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Shop ledger" }));
    expect(await screen.findByRole("navigation", { name: "Ledger desks" })).toBeInTheDocument();
    // The ledger has its own tools, and nothing there adds tickets.
    const tools = within(screen.getByRole("navigation", { name: "Ledger tools" }));
    expect(tools.getAllByRole("link").map((l) => l.textContent)).toEqual(["Home", "Overview", "Export", "Edits"]);
    await userEvent.click(tools.getByRole("link", { name: "Home" }));
    expect(await screen.findByTestId("top-menu")).toBeInTheDocument();
  });
});
