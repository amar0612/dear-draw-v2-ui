import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { answer, casesOf, enter, giveDept, office, pause, remove, resetOffice, seenBy, undo, type Case } from "../../premium/admin/office";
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
