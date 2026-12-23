import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../api/mock/mockClient";
import { renderApp } from "../test/render";
import { BackupCard } from "./BackupCard";
import { AccountError, setAccount, type Account, type AdminList, type AdminMe } from "./client";
import { createPracticeAccount } from "./practice";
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
    setAccount(office({ decide }));
    setSession({ signedIn: true, phone: "+919800000000" });
    admin();
    const [one, own] = await screen.findAllByTestId("admin-request");
    expect(one).toHaveTextContent("Price per ticket₹6→to₹5.50");
    expect(own).toHaveTextContent("Another admin must answer");
    expect(own).toHaveTextContent("Another shop already has this name");
    expect(within(own as HTMLElement).queryByRole("button")).toBeNull();
    await userEvent.click(within(one as HTMLElement).getByRole("button", { name: /Approve/ }));
    await waitFor(() => expect(decide).toHaveBeenCalledWith(LIST.waiting[0], true, undefined));
  });

  it("asks to sign in again when the 12 hours are over", async () => {
    setAccount(office({ requests: () => Promise.reject(new AccountError("step_up_required")) }));
    setSession({ signedIn: true, phone: "+919800000000" });
    admin();
    expect(await screen.findByText(/sign in again every 12 hours/)).toBeInTheDocument();
  });
});
