import { enter } from "../../premium/admin/office";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { addDays, istDate } from "../../premium/draws";
import type { StockBatch } from "../../premium/receipt";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { answerChange, askAdmin, draftOf, takeBack, type Draft } from "../../seller/edits";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

const EMPTY = { bundles: [], credit: [], history: [], requests: [] };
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
    expect(desks().getAllByRole("link").map((a) => a.textContent)).toEqual(["Overview", "Bought", "Sold", "Prizes", "Profit", "Dues", "Export", "Edits"]);
    for (const [name, title] of [["Bought", "Tickets bought"], ["Sold", "Tickets sold"], ["Prizes", "Prize money"], ["Profit", "Profit and loss"], ["Dues", "Dues"], ["Export", "Export"], ["Edits", "Edit history"]] as const) {
      await userEvent.click(desks().getByRole("link", { name }));
      expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
      expect(desks().getByRole("link", { name })).toHaveAttribute("aria-current", "page");
      expect(within(screen.getByRole("main")).queryByRole("button", { name: /^(add|delete|upload|write)/i })).toBeNull();
    }
  });

  it("creates a file first, then downloads it, through the page around the preview when there is one", async () => {
    fill();
    const save = vi.fn().mockResolvedValue({ status: "saved" });
    vi.stubGlobal("claude", { use: () => Promise.resolve({ save }) });
    open("/export?p=all");
    await userEvent.click(await screen.findByTestId("make-csv"));
    const file = await screen.findByTestId("export-file");
    expect(file).toHaveTextContent(/shop-ledger-.*\.csv/);
    expect(save).not.toHaveBeenCalled();
    await userEvent.click(within(file).getByRole("button", { name: "Download CSV" }));
    expect(await screen.findByText(/^Saved\./)).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith({ filename: expect.stringMatching(/\.csv$/) as string, data: expect.any(Blob) as Blob });
    save.mockRejectedValue({ code: "declined" });
    await userEvent.click(within(file).getByRole("button", { name: "Download CSV" }));
    expect(await screen.findByText(/^Not saved\./)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("changes a locked day only after the admin approves", async () => {
    fill();
    open("/bought?p=all");
    await userEvent.click(await screen.findByTestId("party"));
    await userEvent.click(await screen.findByTestId("line"));
    const sheet = await screen.findByTestId("sl-sheet");
    expect(within(sheet).queryByTestId("ed-buy")).toBeNull();
    await userEvent.click(within(sheet).getByTestId("ask-change"));
    await userEvent.clear(within(sheet).getByTestId("ed-buy"));
    await userEvent.type(within(sheet).getByTestId("ed-buy"), "6.5");
    await userEvent.click(within(sheet).getByTestId("ed-save"));
    const guard = await screen.findByTestId("guard");
    expect(guard).toHaveTextContent("Ask the admin to change this?");
    expect(guard).toHaveTextContent("Price per ticketNow₹6→After₹6.50");
    expect(within(guard).getByTestId("guard-yes")).toBeDisabled();
    await userEvent.type(within(guard).getByTestId("guard-why"), "Read the receipt wrong");
    await sure();
    await userEvent.click(within(await screen.findByTestId("guard-sent")).getByRole("button", { name: "Done" }));
    expect(ledger().bundles[0]?.buyPrice).toBe(6);
    expect(ledger().history).toEqual([]);
    expect(ledger().requests).toMatchObject([{ status: "waiting", why: "Read the receipt wrong" }]);
    await userEvent.click(within(sheet).getByRole("button", { name: "Close" }));
    await userEvent.click(desks().getByRole("link", { name: "Edits" }));
    expect(await screen.findByTestId("change-request")).toHaveTextContent("Waiting for the admin");
    cleanup();

    enter("a2");

    renderApp("/premium/admin", createMockClient(), "mock");
    const card = await screen.findByTestId("ledger-request");
    expect(card).toHaveTextContent("Read the receipt wrong");
    await userEvent.click(within(card).getByTestId("open-case"));
    const file = within(await screen.findByTestId("case-file"));
    for (const b of file.getAllByRole("button", { name: "Yes" })) await userEvent.click(b);
    await userEvent.click(file.getByRole("button", { name: /Approve/ }));
    expect(ledger().bundles[0]?.buyPrice).toBe(6.5);
    expect(ledger().history).toMatchObject([{ field: "Price per ticket", from: "₹6", to: "₹6.50", admin: true }]);
    expect(ledger().requests[0]?.status).toBe("approved");
  });

  it("leaves the book alone when the admin declines, and lets the seller take a request back", () => {
    fill();
    const op = { kind: "counts", bundle: "desk-d1", set: [{ num: "54650", kept: 10, returned: 0 }] } as const;
    askAdmin(draftOf({ ...op, set: [...op.set] }) as Draft, "");
    answerChange(ledger().requests[0]?.id ?? "", false, "Send a photo of the receipt");
    expect(ledger().requests).toMatchObject([{ status: "declined", reason: "Send a photo of the receipt" }]);
    expect(ledger().bundles[0]?.unsold).toEqual({ "54654": 10 });
    askAdmin(draftOf({ ...op, set: [...op.set] }) as Draft, "");
    takeBack(ledger().requests[0]?.id ?? "");
    expect(ledger().requests).toHaveLength(1);
  });

  it("fills in a demo month, and takes it all away again", async () => {
    open();
    await userEvent.click(await screen.findByTestId("sl-sample"));
    const feed = await screen.findByTestId("sl-feed");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(within(feed).getByRole("button", { name: "See all" }));
    expect(within(feed).getAllByRole("listitem")).toHaveLength(20);
    expect(ledger().bundles.length).toBeGreaterThan(80);

    await userEvent.click(screen.getByRole("link", { name: /Prize money to collect/ }));
    await userEvent.click(await screen.findByRole("button", { name: "On unsold tickets" }));
    expect((await screen.findAllByTestId("prize")).some((x) => x.textContent?.includes("No prize"))).toBe(true);
    // The ledger only shows it. Collecting is done on the Prizes page.
    expect(screen.queryByRole("button", { name: /^\d{5} .*collected$/ })).toBeNull();

    await userEvent.click(within(screen.getByRole("navigation", { name: "Seller dashboard" })).getByRole("link", { name: "Prizes" }));
    await userEvent.click(within(await screen.findByTestId("wins-ask")).getByRole("button", { name: "Yes, kept it" }));
    await sure();
    await waitFor(() => expect(screen.queryByTestId("wins-ask")).toBeNull());

    await userEvent.click(within(screen.getByRole("navigation", { name: "Seller dashboard" })).getByRole("link", { name: "Ledger" }));
    await userEvent.click(await screen.findByTestId("sl-sample-clear"));
    expect(ledger()).toMatchObject({ bundles: [], credit: [], history: [], requests: [] });
    expect(premiumStore().get().seller.batches).toHaveLength(0);
  });
});
