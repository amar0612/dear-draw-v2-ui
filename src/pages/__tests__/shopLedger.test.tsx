import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { addDays, istDate } from "../../premium/draws";
import type { StockBatch } from "../../premium/receipt";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

const EMPTY = { bundles: [], credit: [], history: [], sellerPrizes: {} };
const yesterday = addDays(istDate(Date.now()), -1);
const ledger = () => shopLedgerStore().get();
const open = (desk = "") => renderApp(`/premium/shop-ledger${desk}`, createMockClient(), "mock");
const desks = () => within(screen.getByRole("navigation", { name: "Ledger desks" }));

/** Ten tickets of each of five numbers for yesterday: two sold to Asha, one without a name, one returned, one kept. */
function fill() {
  const bundle: Bundle = { id: "desk-d1", deskId: "d1", date: yesterday, slot: "1pm", series: "78G", perNumber: 10, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "credit", unsold: { "54654": 10 }, returned: { "54653": 10 }, addedAt: new Date().toISOString() };
  const batch: StockBatch = { id: "d1", slot: "1pm", code: "M10", perNumber: 10, drawDate: yesterday, series: "78G", from: 54650, to: 54654, qty: 50, sold: [54650, 54651, 54652], returned: [54653], sales: [{ n: 54650, who: "Asha", at: 1, price: 8 }, { n: 54651, who: "Asha", at: 1, price: 8 }], settled: true };
  shopLedgerStore().addBundles([bundle]);
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [batch] } }));
}

/** Says yes to the warning: tick, then change. */
async function sure() {
  await userEvent.click(await screen.findByTestId("guard-sure"));
  await userEvent.click(screen.getByTestId("guard-yes"));
}

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
  shopLedgerStore().replaceSample("", EMPTY);
});

describe("shop ledger", () => {
  it("has a desk for each part of the trade and no way to add anything", async () => {
    fill();
    open();
    await screen.findByRole("heading", { name: "Shop ledger" });
    expect(desks().getAllByRole("link").map((a) => a.textContent)).toEqual(["Overview", "Analysis", "Bought", "Sold", "Prizes", "Profit", "Dues", "Export", "Edits"]);
    for (const [name, title] of [["Analysis", "Analysis"], ["Bought", "Tickets bought"], ["Sold", "Tickets sold"], ["Prizes", "Prize money"], ["Profit", "Profit and loss"], ["Dues", "Dues"], ["Export", "Export"], ["Edits", "Edit history"]] as const) {
      await userEvent.click(desks().getByRole("link", { name }));
      expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
      expect(desks().getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      expect(within(screen.getByRole("main")).queryByRole("button", { name: /^(add|delete|upload|write)/i })).toBeNull();
    }
  });

  it("corrects a purchase and keeps the old version for good", async () => {
    fill();
    open("/bought?p=all");
    await userEvent.click(await screen.findByTestId("party"));
    await userEvent.click(await screen.findByTestId("line"));
    const sheet = await screen.findByTestId("sl-sheet");
    const price = within(sheet).getByTestId("ed-buy");
    await userEvent.clear(price);
    await userEvent.type(price, "6.5");
    await userEvent.clear(within(sheet).getByTestId("ed-paid"));
    await userEvent.type(within(sheet).getByTestId("ed-paid"), "999");
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("between ₹0 and ₹325");
    expect(ledger().history).toEqual([]);
    await userEvent.clear(within(sheet).getByTestId("ed-paid"));
    await userEvent.type(within(sheet).getByTestId("ed-paid"), "100");
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    // It warns first, and does nothing until the seller says it was checked.
    const guard = await screen.findByTestId("guard");
    expect(guard).toHaveTextContent("Price per ticketNow₹6→After₹6.50");
    expect(within(guard).getByTestId("guard-yes")).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("guard")).toBeNull();
    expect(ledger().history).toEqual([]);
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    await sure();
    expect(ledger().bundles[0]).toMatchObject({ buyPrice: 6.5, paidSoFar: 100 });
    expect(within(sheet).getAllByTestId("edit").map((x) => x.querySelector("p")?.textContent)).toEqual(["Price per ticket: ₹6 →changed to ₹6.50", "Paid so far: ₹0 →changed to ₹100"]);

    // The draw has happened: what was kept can be corrected, what was returned cannot.
    await userEvent.click(within(sheet).getByRole("button", { name: "54654, 10 kept" }));
    expect(within(sheet).queryByRole("button", { name: "One more returned" })).toBeNull();
    await userEvent.click(within(sheet).getByRole("button", { name: "One fewer kept" }));
    expect(ledger().bundles[0]?.unsold).toEqual({ "54654": 10 });
    await userEvent.click(within(sheet).getByRole("button", { name: "Check 54654" }));
    await sure();
    expect(ledger().bundles[0]?.unsold).toEqual({ "54654": 9 });
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await userEvent.click(desks().getByRole("link", { name: "Edits" }));
    expect(await screen.findAllByTestId("edit")).toHaveLength(3);
    // ₹325 less ₹65 for the return and ₹100 paid.
    await userEvent.click(desks().getByRole("link", { name: "Dues" }));
    await userEvent.click(await screen.findByRole("button", { name: "Agencies" }));
    expect(screen.getByTestId("dues-total")).toHaveTextContent("₹160");
  });

  it("puts a sale on credit with a name, then takes a part payment", async () => {
    fill();
    open("/sold?p=all");
    await userEvent.click((await screen.findAllByTestId("party"))[1] as HTMLElement);
    await userEvent.click(await screen.findByTestId("line"));
    const sheet = await screen.findByTestId("sale-sheet");
    await userEvent.click(within(sheet).getByRole("button", { name: "On credit" }));
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    expect(within(sheet).getByRole("alert")).toHaveTextContent("Type the customer's name");
    await userEvent.type(within(sheet).getByTestId("ed-who"), "Ravi");
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    await sure();
    expect(ledger().credit).toMatchObject([{ party: "Ravi", amount: 70, settled: 0 }]);
    expect(ledger().history.map((e) => `${e.field}: ${e.from} > ${e.to}`)).toEqual(["Customer: Unknown customer > Ravi", "Payment: Paid > On credit", "Paid so far: ₹70 > ₹0"]);
    expect(premiumStore().get().seller.batches[0]?.sales).toHaveLength(3);

    await userEvent.click(desks().getByRole("link", { name: "Dues" }));
    await userEvent.click(await screen.findByTestId("party"));
    const party = await screen.findByTestId("sl-party");
    await userEvent.click(within(party).getByRole("button", { name: /Gave on credit/ }));
    await userEvent.clear(within(party).getByTestId("pay-amount"));
    await userEvent.type(within(party).getByTestId("pay-amount"), "30{Enter}");
    await sure();
    expect(ledger().credit[0]?.settled).toBe(30);
    expect(party).toHaveTextContent("Owes you₹40");
    await userEvent.click(within(party).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.getByTestId("dues-total")).toHaveTextContent("₹40"));
  });

  it("fills in a demo month with winners, collects a prize and takes it all away again", async () => {
    open();
    await userEvent.click(await screen.findByTestId("sl-sample"));
    const feed = await screen.findByTestId("sl-feed");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(within(feed).getByRole("button", { name: "See all" }));
    expect(within(feed).getAllByRole("listitem")).toHaveLength(20);
    const bundles = ledger().bundles.length;
    expect(bundles).toBeGreaterThan(80);

    await userEvent.click(screen.getByRole("link", { name: /Prize money to collect/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Not collected" }));
    const due = (await screen.findAllByRole("button", { name: /^\d{5} .* collected$/ }))[0] as HTMLElement;
    const before = ledger().history.length;
    await userEvent.click(due);
    expect(ledger().history).toHaveLength(before);
    await sure();
    expect(ledger().history).toHaveLength(before + 1);
    expect(ledger().history[0]).toMatchObject({ from: "Not collected", to: "Collected" });
    await userEvent.click(screen.getByRole("button", { name: "On unsold tickets" }));
    expect((await screen.findAllByTestId("prize")).some((x) => x.textContent?.includes("No prize"))).toBe(true);

    await userEvent.click(screen.getByRole("link", { name: "Open Prizes" }));
    await userEvent.click(await screen.findByTestId("open-rates"));
    const rates = await screen.findByTestId("prizes-sheet");
    expect(rates).toHaveTextContent("sample amounts");
    await userEvent.clear(within(rates).getByTestId("rate-fifth"));
    await userEvent.type(within(rates).getByTestId("rate-fifth"), "12");
    await userEvent.click(within(rates).getByTestId("rates-save"));
    await sure();
    expect(ledger().sellerPrizes.fifth).toBe(12);

    // The first prize question is answered on the Prizes page, and a prize is collected there in one tap.
    await userEvent.click(within(screen.getByTestId("wins-ask")).getByRole("button", { name: "Yes, kept it" }));
    expect(screen.queryByTestId("wins-ask")).toBeNull();
    const wins = screen.getAllByTestId("win").length;
    const waiting = screen.getByTestId("wins-due").textContent;
    await userEvent.click(within(screen.getAllByTestId("win")[0] as HTMLElement).getByRole("button"));
    expect(screen.getAllByTestId("win").length).toBeLessThanOrEqual(wins);
    expect(screen.getByTestId("wins-due").textContent).not.toBe(waiting);

    await userEvent.click(within(screen.getByRole("navigation", { name: "Seller dashboard" })).getByRole("link", { name: "Ledger" }));
    await userEvent.click(await screen.findByTestId("sl-sample-clear"));
    // The seller's own prize amounts and their history are not part of the demo.
    expect(ledger()).toMatchObject({ bundles: [], credit: [], sellerPrizes: { fifth: 12 }, history: [{ item: "rates" }] });
    expect(premiumStore().get().seller.batches).toHaveLength(0);
  });
});
