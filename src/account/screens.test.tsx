import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../api/mock/mockClient";
import { renderApp } from "../test/render";
import { BackupCard } from "./BackupCard";
import { AccountError, setAccount, type Account, type AdminList, type AdminMe } from "./client";
import { createPracticeAccount } from "./practice";
import type { AdminCase } from "./proof";
import { premiumStore } from "../premium/store";
import { resetBackup } from "./backup";
import { resetSession, session, setSession } from "./session";

const LIST: AdminList = {
  waiting_total: 2, answered: [],
  waiting: [
    { id: "r1", what: "ledger", created_at: "2026-12-23T04:00:00.000Z", why: "Wrong price", sha256: "a", shop: "Joy Lottery", own: false, name_taken: false, changes: [{ kind: "bundle", id: "x", about: { series: "78G", from: 100, to: 103, slot: "8pm", date: "2026-12-22" }, was: { buyPrice: 6 }, became: { buyPrice: 5.5 } }] },
    { id: "r2", what: "shop_name", created_at: "2026-12-23T04:00:00.000Z", why: null, sha256: "b", shop: "Joy Lottery", own: true, name_taken: true, changes: [{ kind: "shop", id: "shop", about: {}, was: { name: "Joy Lottery" }, became: { name: "Lucky" } }] }
  ]
};
const office = (o: Partial<Account> = {}, me: AdminMe = { roles: ["operations_admin"], ready: true, can_answer: true }): Account => ({ ...createPracticeAccount(), practice: false, me: () => Promise.resolve(me), requests: () => Promise.resolve(LIST), ...o });
const admin = () => renderApp("/premium/admin", createMockClient(), "mock");
beforeEach(() => { localStorage.clear(); resetSession(); resetBackup(); });
afterEach(() => { cleanup(); setAccount(undefined); setSession({ signedIn: false }); });

describe("signing in to back up", () => {
  it("asks for the number, a code and the password, and never keeps the password", async () => {
    render(<BackupCard now={Date.now()} />);
    await userEvent.click(await screen.findByTestId("backup-on"));
    const box = await screen.findByTestId("sign-in");
    await userEvent.type(within(box).getByTestId("acc-phone"), "9800000000");
    await userEvent.click(within(box).getByTestId("acc-next"));
    await userEvent.type(await within(box).findByTestId("acc-code"), "111111");
    await userEvent.click(within(box).getByTestId("acc-next"));
    expect(await within(box).findByRole("alert")).toHaveTextContent("That code isn't right");
    await userEvent.clear(within(box).getByTestId("acc-code"));
    await userEvent.type(within(box).getByTestId("acc-code"), "123456");
    await userEvent.click(within(box).getByTestId("acc-next"));
    await userEvent.type(await within(box).findByTestId("acc-pass"), "secret-words");
    await userEvent.click(within(box).getByTestId("acc-next"));
    await waitFor(() => expect(screen.getByTestId("backup")).toHaveTextContent("Your ledger is backed up"));
    expect(session()).toMatchObject({ signedIn: true, phone: "+919800000000" });
    expect(JSON.stringify({ ...localStorage })).not.toContain("secret-words");
  });
});

describe("the real admin office", () => {
  it("lets nobody in without signing in, nor an account that isn't an admin", async () => {
    setAccount(office({}, { roles: [], ready: false, can_answer: false }));
    admin();
    expect(await screen.findByTestId("admin-sign-in")).toHaveTextContent("Sign in");
    expect(screen.queryByTestId("admin-request")).toBeNull();
    cleanup();
    setSession({ signedIn: true, phone: "+919800000000" });
    admin();
    expect(await screen.findByText(/This account isn't an admin/)).toBeInTheDocument();
    expect(screen.queryByTestId("admin-request")).toBeNull();
  });

  it("shows the server's change, sends the answer, and gives no buttons for the admin's own shop", async () => {
    const decide = vi.fn<Account["decide"]>(() => Promise.resolve("approved"));
    const SENT = { id: "p1", item: "agency_receipt" as const, asked_at: "", sent_at: "2026-12-23T05:00:00.000Z", opened: false };
    const now: AdminCase = { id: "r1", what: "ledger", sha256: "a", own: false, checks: ["proven", "no_hidden_win", "money_right"], can_skip: false, with_us_since: "2026-05-01T00:00:00.000Z", other_requests: 0, declined_before: 0, name: null, proof: [],
      items: [{ about: {}, was: { tickets: 20, sold: 15, returned: 0, kept: 5, bill: 120, sales: 105 }, becomes: { tickets: 20, sold: 15, returned: 0, kept: 5, bill: 110, sales: 105 }, numbers: ["00102"], result: "provisional",
        wins: [{ number: "00102", tier: "fifth", asked: true, sold: 5, returned: 0, kept: 0 }], buyers: ["Bimal|credit"], changed_before: 0 }] };
    const proof = { ...createPracticeAccount().proof, open: () => Promise.resolve({ ...now }), ask: vi.fn(() => { now.proof = [{ ...SENT, sent_at: null }]; return Promise.resolve(); }),
      picture: () => { now.proof = [{ ...SENT, opened: true }]; return Promise.resolve("data:image/jpeg;base64,AAAA"); } };
    setAccount(office({ decide, proof }));
    setSession({ signedIn: true, phone: "+919800000000" });
    admin();
    const [one, own] = await screen.findAllByTestId("admin-request");
    expect(one).toHaveTextContent("Price per ticket₹6→to₹5.50");
    expect(own).toHaveTextContent("Another admin must answer");
    expect(own).toHaveTextContent("Another shop already has this name");
    expect(within(own as HTMLElement).queryByRole("button")).toBeNull();
    await userEvent.click(within(one as HTMLElement).getByTestId("open-case"));
    const box = within(await screen.findByTestId("real-case"));
    const facts = async (t: string) => (await box.findByText(t)).closest("li") as HTMLElement;
    expect(await facts("00102 is a winning number")).toHaveTextContent("5th prize");
    expect(await facts("Agency bill")).toHaveTextContent("₹120 → ₹110");
    expect(await facts("Sold to, in the book now")).toHaveTextContent("Bimal, on credit");
    const yes = () => box.getByRole("button", { name: "Approve" });
    for (const b of box.getAllByRole("button", { name: "Yes" })) await userEvent.click(b);
    expect(yes()).toBeEnabled();
    // A photo is asked for and comes: it must be opened before a yes.
    await userEvent.click(box.getByTestId("ask-proof"));
    await userEvent.click(box.getByRole("button", { name: "Photo of the agency receipt" }));
    expect(await box.findByText(/Waiting for the seller/)).toBeInTheDocument();
    expect(proof.ask).toHaveBeenCalledWith("r1", "agency_receipt");
    now.proof = [{ ...SENT, opened: false }];
    await userEvent.click(box.getByRole("button", { name: "See if it has come" }));
    await waitFor(() => expect(yes()).toBeDisabled());
    await userEvent.click(box.getByRole("button", { name: "Open" }));
    const view = within(await screen.findByTestId("photo-viewer"));
    expect(view.getByAltText("Photo of the agency receipt")).toHaveAttribute("src", "data:image/jpeg;base64,AAAA");
    await userEvent.click(view.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(yes()).toBeEnabled());
    await userEvent.click(yes());
    await waitFor(() => expect(decide).toHaveBeenCalledWith(LIST.waiting[0], true, undefined, { proven: true, no_hidden_win: true, money_right: true }));
    await waitFor(() => expect(screen.queryByTestId("real-case")).toBeNull());
  });

  it("asks the seller for the photo on their desk, only while a request waits", async () => {
    const wanted = vi.fn(() => Promise.resolve([{ id: "p1", item: "shop_sign" as const, client_id: "n1", what: "shop_name" as const, asked_at: "" }]));
    setAccount(office({ proof: { ...createPracticeAccount().proof, wanted } }));
    setSession({ signedIn: true, phone: "+919800000000" });
    const desk = () => { premiumStore().update((s) => ({ ...s, role: "seller", seller: { ...s.seller, name: "Joy", hasOpened: true } })); renderApp("/premium/seller", createMockClient(), "mock"); };
    desk();
    expect(await screen.findByTestId("shop-status")).toBeInTheDocument();
    expect(wanted).not.toHaveBeenCalled();
    cleanup();
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, nameRequest: { name: "Joy Star", at: 1, status: "waiting" } } }));
    desk();
    expect(await screen.findByTestId("proof-ask")).toHaveTextContent("The admin needs: Photo of your shop's sign");
  });

  it("asks to sign in again when the 12 hours are over", async () => {
    setAccount(office({ requests: () => Promise.reject(new AccountError("step_up_required")) }));
    setSession({ signedIn: true, phone: "+919800000000" });
    admin();
    expect(await screen.findByText(/sign in again every 12 hours/)).toBeInTheDocument();
  });
});
