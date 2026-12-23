import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { CHECKS } from "../../premium/admin/proof";
import { answer, askProof, casesOf, enter, mark, sendProof, workOf, giveDept, office, pause, remove, resetOffice, seenBy, undo, type Case } from "../../premium/admin/office";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import type { Bundle } from "../../seller/domain";
import { askAdmin, draftOf, type Draft } from "../../seller/edits";
import { shopLedgerStore } from "../../seller/store";
import { renderApp } from "../../test/render";

const bundle: Bundle = { id: "b1", date: "2026-01-05", slot: "1pm", series: "78G", perNumber: 10, from: 54650, to: 54654, buyPrice: 6, sellPrice: 7, supplier: "Agency One", paid: "now", unsold: {}, addedAt: "2026-01-05T04:00:00.000Z" };
const book = () => shopLedgerStore().get();
const seller = () => premiumStore().get().seller;
const seen = () => seenBy(office(), casesOf(office(), seller(), book().requests));
const one = (dept: Case["dept"], sample = true) => seen().find((c) => c.dept === dept && !!c.sample === sample) as Case;
const yes = (c: Case) => CHECKS[c.dept].forEach((_, i) => mark(c, i, true));
const last = () => office().log[0]?.id ?? "";

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  resetPremiumStore(localStorage); resetOffice();
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "My Shop" } }));
  shopLedgerStore().replaceSample("", { bundles: [bundle], credit: [], history: [], requests: [] });
});

describe("the way in", () => {
  it("goes from Menu to Settings, Regulation, Administration, and asks for a password and code", async () => {
    renderApp("/", createMockClient(), "mock");
    await userEvent.click(await screen.findByTestId("top-menu"));
    await userEvent.click(within(screen.getByTestId("top-guide")).getByRole("link", { name: /Settings/ }));
    const main = within(screen.getByRole("main"));
    await userEvent.click(await main.findByRole("link", { name: /Regulation/ }));
    await userEvent.click(await main.findByRole("link", { name: /Administration/ }));
    await userEvent.click(await screen.findByTestId("door-a3"));
    const box = within(screen.getByTestId("admin-login"));
    await userEvent.type(box.getByTestId("adm-pass"), "secret-words");
    await userEvent.type(box.getByTestId("adm-code"), "111111");
    await userEvent.click(box.getByTestId("adm-enter"));
    expect(box.getByRole("alert")).toHaveTextContent("That code isn't right");
    await userEvent.clear(box.getByTestId("adm-code"));
    await userEvent.type(box.getByTestId("adm-code"), "123456");
    await userEvent.click(box.getByTestId("adm-enter"));
    expect(await screen.findByRole("heading", { name: "Admin 3" })).toBeInTheDocument();
    expect(screen.queryByTestId("ofc-team")).toBeNull();
    expect(screen.queryByTestId("name-request")).toBeNull();
    expect(JSON.stringify({ ...localStorage })).not.toContain("secret-words");
    // Being an admin does not sign anyone in as a seller.
    expect(premiumStore().get().role).toBeNull();
  });
});

describe("departments", () => {
  it("shows each admin only their own, and refuses the rest", () => {
    enter("a1");
    expect(new Set(seen().map((c) => c.dept))).toEqual(new Set(["names", "verify"]));
    const help = office().samples?.find((c) => c.dept === "help") as Case;
    answer(help, true);
    remove(one("names"), "Sent twice");
    giveDept("help", "a1");
    pause("a2", true);
    expect(office()).toMatchObject({ log: [], off: [], holds: { help: "a3" } });
    expect(office().samples).toContain(help);
  });

  it("sends results and payments on to the super admin", () => {
    enter("a3");
    answer(one("results"), true);
    expect(one("results").checked).toBeUndefined();
    yes(one("results"));
    answer(one("results"), true);
    expect(seen().some((c) => c.dept === "results")).toBe(false);
    enter("super");
    expect(one("results").checked?.by).toBe("a3");
    answer(one("results"), true);
    expect(seen().some((c) => c.dept === "results")).toBe(false);
  });

  it("lets the super admin move a department and pause an admin", () => {
    enter("super");
    giveDept("names", "a2");
    pause("a1", true);
    expect(enter("a1")).toMatch(/paused/);
    enter("a2");
    expect(seen().some((c) => c.dept === "names")).toBe(true);
  });
});

describe("the super admin's last word", () => {
  it("takes back an approved ledger change exactly, and keeps both in the history", () => {
    askAdmin(draftOf({ kind: "purchase", bundle: "b1", supplier: "Agency One", buyPrice: 5, sellPrice: 7, paid: "now" }) as Draft, "Wrong price");
    enter("a2");
    yes(one("ledger", false));
    answer(one("ledger", false), true);
    expect(book().bundles[0]?.buyPrice).toBe(5);
    expect(undo(last())).toMatch(/can't be undone/);
    enter("super");
    const id = last();
    expect(undo(id)).toBeNull();
    expect(book().bundles[0]).toEqual(bundle);
    expect(book().history.map((e) => [e.from, e.to])).toEqual([["₹5", "₹6"], ["₹6", "₹5"]]);
    expect(book().requests[0]?.status).toBe("waiting");
    expect(undo(id)).toMatch(/can't be undone/);
  });

  it("does not undo over a newer change", () => {
    askAdmin(draftOf({ kind: "purchase", bundle: "b1", supplier: "Agency One", buyPrice: 5, sellPrice: 7, paid: "now" }) as Draft, "");
    enter("super");
    answer(one("ledger", false), true);
    draftOf({ kind: "purchase", bundle: "b1", supplier: "Agency Two", buyPrice: 5, sellPrice: 7, paid: "now" })?.apply(true);
    expect(undo(last())).toMatch(/changed this again/);
    expect(book().bundles[0]).toMatchObject({ buyPrice: 5, supplier: "Agency Two" });
  });

  it("removes a request, tells the seller, and can bring it back", () => {
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, nameRequest: { name: "New Name", at: 1, status: "waiting" } } }));
    enter("super");
    remove(one("names", false), "Sent twice");
    expect(seller()).toMatchObject({ name: "My Shop", nameRequest: { status: "declined", reason: "Removed by the super admin: Sent twice" } });
    expect(undo(last())).toBeNull();
    expect(seller().nameRequest).toMatchObject({ name: "New Name", status: "waiting" });
    answer(one("names", false), true);
    expect(seller().name).toBe("New Name");
    expect(undo(last())).toBeNull();
    expect(seller()).toMatchObject({ name: "My Shop", nameRequest: { name: "New Name", status: "waiting" } });
  });
});

describe("the case file", () => {
  const openCase = async (heading: string) => {
    renderApp("/settings/administration", createMockClient(), "mock");
    const card = (await screen.findByRole("heading", { name: heading })).closest("li") as HTMLElement;
    await userEvent.click(within(card).getByTestId("open-case"));
    return within(await screen.findByTestId("case-file"));
  };

  it("shows the papers and our records, and an admin can approve only after every check", async () => {
    enter("a3");
    const file = await openCase("One number typed wrong");
    const facts = () => file.getAllByRole("listitem").map((x) => x.textContent);
    expect(facts()).toContain("The official sheet shows1243");
    await userEvent.click(file.getByTestId("paper"));
    const view = within(await screen.findByTestId("photo-viewer"));
    await userEvent.click(view.getByTestId("view-bigger"));
    expect(view.getByAltText("Official sheet, 4th prize").parentElement).toHaveStyle({ width: "175%" });
    await userEvent.click(view.getByRole("button", { name: "Close" }));
    await userEvent.click(file.getByTestId("case-tool"));
    expect(await file.findByText("The second source shows", {}, { timeout: 3000 })).toBeInTheDocument();
    const approve = () => file.getByRole("button", { name: "Looks right" });
    expect(approve()).toBeDisabled();
    const [first, ...rest] = file.getAllByRole("button", { name: "Yes" });
    for (const b of rest) await userEvent.click(b);
    await userEvent.click(file.getAllByRole("button", { name: "No" })[0] as HTMLElement);
    expect(approve()).toBeDisabled();
    expect(file.getByText(/can't be approved/)).toBeInTheDocument();
    await userEvent.click(first as HTMLElement);
    await userEvent.click(approve());
    expect(screen.queryByTestId("case-file")).toBeNull();
    expect(office().log[0]).toMatchObject({ act: "checked", proof: "3 of 3 checks passed, 1 photo opened" });
  });

  it("lets the super admin decide without the checks, and writes that down", async () => {
    enter("super");
    const file = await openCase("Cannot sign in on a new phone");
    await userEvent.click(file.getByRole("button", { name: "Approve" }));
    expect(office().log[0]).toMatchObject({ act: "approved", proof: "0 of 3 checks passed, 0 photos opened" });
  });

  it("asks the seller for a photo, which reaches their desk and comes back to the case", async () => {
    premiumStore().update((s) => ({ ...s, role: "seller", seller: { ...s.seller, hasOpened: true, nameRequest: { name: "New Name", at: 1, status: "waiting" } } }));
    enter("a1");
    const mine = one("names", false);
    askProof(mine, "Photo of your trade licence");
    const app = renderApp("/premium/seller", createMockClient(), "mock");
    expect(await screen.findByTestId("proof-ask")).toHaveTextContent("The admin needs: Photo of your trade licence");
    app.unmount();
    sendProof(mine, "data:image/jpeg;base64,AAAA");
    expect(workOf(office(), mine).reply?.what).toBe("Photo of your trade licence");
    // The same request sent again starts with nothing checked.
    expect(workOf(office(), { ...mine, at: 2 })).toEqual({ at: 2, marks: {}, opened: [] });
  });

  it("warns when a locked change is about a winning ticket", async () => {
    const api = createMockClient();
    const { data } = await api.listResults({ limit: 20 });
    const r = data.find((x) => x.definition_id === "nl-dear-1pm" && x.tiers.some((t) => t.id === "second" && t.entries.length));
    const win = (r?.tiers.find((t) => t.id === "second")?.entries[0] ?? "").slice(-5);
    const n = Number(win);
    shopLedgerStore().replaceSample("", { bundles: [{ ...bundle, date: r?.draw_date ?? "", from: n, to: n }], credit: [], history: [], requests: [] });
    askAdmin(draftOf({ kind: "counts", bundle: "b1", set: [{ num: win, kept: 10, returned: 0 }] }) as Draft, "It was not sold");
    enter("a2");
    renderApp("/settings/administration", api, "mock");
    await userEvent.click(within(await screen.findByTestId("ledger-request")).getByTestId("open-case"));
    const file = within(await screen.findByTestId("case-file"));
    expect(await file.findByText(`${win} is a winning number`)).toBeInTheDocument();
    expect(file.getByText("Shop's profit on them").closest("li")).toHaveTextContent("→");
  });
});
