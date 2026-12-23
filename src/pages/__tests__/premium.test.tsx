import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CallSheet } from "../../premium/components/CallSheet";
import { answerAsk, sendAsk } from "../../premium/asks";
import { nextDrawDate } from "../../premium/draws";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { checkedAt } from "../../test/checkedShop";
import { renderApp } from "../../test/render";

const api = () => stubApi({ draw: drawOf("pending"), result: null });

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
});

describe("login screens", () => {
  it("customer login checks the form, never stores the password, then opens the buyer demo", async () => {
    renderApp("/premium/login/customer", api(), "mock");
    await screen.findByTestId("login-customer");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(screen.getByTestId("login-msg")).toHaveTextContent(/Enter your phone number/);
    await userEvent.type(screen.getByTestId("login-user"), "9876543210");
    await userEvent.type(screen.getByTestId("login-pass"), "abc");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(screen.getByTestId("login-msg")).toHaveTextContent(/at least 6/);
    await userEvent.type(screen.getByTestId("login-pass"), "defgh");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(screen.getByTestId("login-msg")).toHaveTextContent(/not connected yet/);
    expect(JSON.stringify({ ...localStorage })).not.toContain("abcdefgh");
    await waitFor(() => expect(premiumStore().get().role).toBe("customer"));
  });

  it("sign-up asks for matching passwords", async () => {
    renderApp("/premium/login/seller", api(), "mock");
    await userEvent.click(await screen.findByTestId("login-signup"));
    expect(screen.getByRole("heading", { name: "Register your shop" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Shop name"), "Rani Lottery");
    await userEvent.type(screen.getByTestId("login-user"), "9876543210");
    await userEvent.type(screen.getByTestId("login-pass"), "secret123");
    await userEvent.type(screen.getByLabelText("Confirm password"), "secret124");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(screen.getByTestId("login-msg")).toHaveTextContent(/don't match/);
  });

  it("shows and hides the password", async () => {
    renderApp("/premium/login/customer", api(), "mock");
    const pass = await screen.findByTestId("login-pass");
    expect(pass).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pass).toHaveAttribute("type", "text");
  });
});

describe("login popup", () => {
  it("opens over the sign-in page, switches role, and closes with Escape", async () => {
    renderApp("/premium", api(), "mock");
    expect(await screen.findByTestId("role-customer")).toHaveAccessibleName("Find my ticket Customer login");
    expect(screen.getByTestId("role-seller")).toHaveAccessibleName("Open my shop Seller login");
    await userEvent.click(screen.getByTestId("role-customer"));
    expect(await screen.findByRole("dialog", { name: "Login" })).toBeInTheDocument();
    expect(screen.getByTestId("role-customer")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("login-as-seller"));
    expect(await screen.findByRole("dialog", { name: "Seller login" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByTestId("role-seller")).toBeInTheDocument();
  });

  it("closes without signing in when opened from a link", async () => {
    renderApp("/premium/login/seller", api(), "mock");
    await screen.findByTestId("login-seller");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(premiumStore().get().role).toBeNull();
  });
});

describe("premium demo", () => {
  it("signs in as a seller, reads the sample receipt, and lists the stock", async () => {
    renderApp("/premium", api(), "mock");
    await userEvent.click(await screen.findByTestId("role-seller"));
    await screen.findByTestId("login-seller");
    await userEvent.type(screen.getByTestId("login-user"), "DD-1024");
    await userEvent.type(screen.getByTestId("login-pass"), "secret123");
    await userEvent.click(screen.getByTestId("login-submit"));
    await userEvent.click(await screen.findByTestId("add-scan", {}, { timeout: 4000 }));
    await userEvent.click(await screen.findByTestId("sample-receipt"));
    const review = await screen.findByTestId("receipt-review");
    expect(within(review).getAllByTestId("review-row")).toHaveLength(10);
    await userEvent.click(within(review).getByTestId("review-save"));
    expect(premiumStore().get().seller.batches).toHaveLength(10);
    expect(premiumStore().get().role).toBe("seller");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByTestId("add-tickets")).toBeNull();
    await userEvent.click(screen.getByRole("link", { name: "Open your tickets" }));
    expect((await screen.findAllByTestId("stock-item")).length).toBeGreaterThan(0);
    expect(screen.getByText(/made up/)).toBeInTheDocument();
  });

  it("shows nearby shops after location is on, and finds the seller's own number", async () => {
    premiumStore().update((s) => ({
      ...s,
      seller: {
        ...s.seller,
        sharing: true, name: "Test Shop",
        loc: { x: 75.2, y: 30.6 }, check: checkedAt({ x: 75.2, y: 30.6 }),
        batches: (["1pm", "6pm", "8pm"] as const).flatMap((slot) =>
          ["2026-12-14", "2026-12-15", new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10), new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10)].map((d, i) => ({ id: `t-${slot}-${i}`, slot, code: "M5", perNumber: 5, drawDate: d, series: "11Q", from: 99901, to: 99950, qty: 250, sold: [] }))
        )
      }
    }));
    renderApp("/premium/explore", api(), "mock");
    await userEvent.click(within(await screen.findByTestId("locate-card")).getByRole("button", { name: /Use the demo location/ }));
    expect(await screen.findByText("Shops you can see")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("find-input"), "99920");
    const res = await screen.findByTestId("find-results");
    await waitFor(() => expect(res).toHaveTextContent(/available at/));
    expect(within(res).getAllByRole("button", { name: /Test Shop/ }).length).toBeGreaterThan(0);
  });

  it("unlocks a zone and a state pass without any payment", async () => {
    premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: { x: 74.7, y: 30.3 } } }));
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

  it("finds a number the customer asks for and marks it sold, with a vibration", async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const future = new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10);
    premiumStore().update((s) => ({
      ...s,
      role: "seller",
      seller: { ...s.seller, name: "Test Shop", batches: [{ id: "v1", slot: "8pm", code: "E5", perNumber: 5, drawDate: future, series: "78G", from: 54650, to: 54699, qty: 250, sold: [] }] }
    }));
    renderApp("/premium/tickets", api(), "mock");
    await userEvent.type(await screen.findByTestId("voice-input"), "five four six six zero");
    const hit = await screen.findByTestId("voice-hit");
    expect(hit).toHaveTextContent(/In stock · 5 tickets/);
    await userEvent.click(within(hit).getByTestId("mark-sold"));
    expect(vibrate).toHaveBeenCalled();
    expect(premiumStore().get().seller.batches[0]?.sold).toEqual([54660]);
    expect(premiumStore().get().seller.updatedAt).toBeGreaterThan(0);
    expect(await within(hit).findByText("Marked sold")).toBeInTheDocument();
    await userEvent.clear(screen.getByTestId("voice-input"));
    await userEvent.type(screen.getByTestId("voice-input"), "54750");
    expect(await screen.findByTestId("voice-none")).toHaveTextContent(/54750 is not in your stock/);
  });

  it("lets the seller go offline or mark the shop out of stock", async () => {
    const future = new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10);
    premiumStore().update((s) => ({
      ...s,
      role: "seller",
      seller: { ...s.seller, name: "Test Shop", loc: { x: 75, y: 30.5 }, check: null, batches: [{ id: "o1", slot: "8pm", code: "E5", perNumber: 5, drawDate: future, series: "78G", from: 54650, to: 54651, qty: 10, sold: [] }] }
    }));
    renderApp("/premium/seller", api(), "mock");
    const status = await screen.findByTestId("shop-status");
    expect(status).toHaveTextContent(/Offline · hidden from customers.*closed until you tap Go live/);
    await userEvent.click(within(status).getByRole("button", { name: "Go live" }));
    expect(status).toHaveTextContent(/Live · hidden until your shop is checked/);
    act(() => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, check: checkedAt({ x: 75, y: 30.5 }) } })));
    expect(status).toHaveTextContent(/Live · customers nearby can see you/);
    await userEvent.click(within(status).getByRole("button", { name: "Out of stock" }));
    expect(premiumStore().get().seller.outOfStock).toBe(true);
    expect(status).toHaveTextContent(/Live · out of stock/);
    await userEvent.click(within(status).getByRole("button", { name: "Go offline" }));
    expect(premiumStore().get().seller.sharing).toBe(false);
    expect(status).toHaveTextContent(/Offline · hidden from customers/);
  });

  it("guides a new seller, fills a sample shop on request and clears only the sample", async () => {
    renderApp("/premium/seller", api(), "mock");
    const setup = await screen.findByTestId("setup");
    expect(setup).toHaveTextContent("0 of 4 done");
    await userEvent.click(within(setup).getByRole("button", { name: "Type the name" }));
    expect(screen.getByTestId("shop-name")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(within(setup).getByTestId("sample-shop"));
    expect(screen.queryByTestId("setup")).toBeNull();
    expect(screen.queryByText("Customers asking for a call")).toBeNull();
    expect(Number(screen.getByTestId("open-numbers").textContent)).toBeGreaterThan(0);
    const own = { id: "mine", slot: "8pm" as const, code: "E5", perNumber: 5, drawDate: new Date(Date.now() + 29.5 * 3600_000).toISOString().slice(0, 10), series: "11Q", from: 100, to: 109, qty: 50, sold: [] };
    act(() => premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [...s.seller.batches, own] } })));
    await userEvent.click(screen.getByTestId("clear-sample"));
    const { seller, asks } = premiumStore().get();
    expect(seller.batches.map((b) => b.id)).toEqual(["mine"]);
    expect([seller.name, seller.loc, asks]).toEqual(["", null, []]);
  });

  it("shows the seller's own winning numbers in today's feed", async () => {
    const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
    const now = new Date(`${today}T14:00:00+05:30`);
    const result = makeResult({ draw_id: `nl-dear-1pm:${today}`, draw_date: today, tiers: [{ id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] }, { id: "third", label: "3rd prize", ordered: false, entries: ["4653"] }] });
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, batches: [{ id: "w", slot: "1pm", code: "M5", perNumber: 5, drawDate: today, series: "78G", from: 54650, to: 54659, qty: 50, sold: [] }] } }));
    renderApp("/premium/seller", stubApi({ draw: drawOf("published"), result }, { listResults: async () => ({ data: [result], page: { limit: 100, next_cursor: null } }) }), "mock", { clock: () => now });
    const feed = await screen.findByTestId("day-feed");
    expect(await within(feed).findByText("1 winning number")).toBeInTheDocument();
    expect(feed).toHaveTextContent(/54653 3rd/);
    expect(feed).toHaveTextContent("67Z 98148");
    expect(feed).toHaveTextContent(/Dear 6 PM.*in 4 h 0 min/);
  });

  it("clears saved positions from an earlier demo map", () => {
    localStorage.setItem("dd.premium.v1", JSON.stringify({ version: 1, role: "customer", area: "cb", seller: { name: "A", phone: "", loc: { x: 1, y: 1 }, sharing: true, batches: [] }, customer: { home: { x: 2, y: 2 }, unlocked: {}, passUntil: null } }));
    resetPremiumStore(localStorage);
    const s = premiumStore().get();
    expect(s.seller.loc).toBeNull();
    expect(s.customer.home).toBeNull();
    expect(s.seller.name).toBe("A");
  });

  it("hides shop phone numbers, and offers a call only after the seller says yes", async () => {
    premiumStore().update((s) => ({ ...s, customer: { ...s.customer, home: { x: 74.7, y: 30.3 } } }));
    renderApp("/premium/explore", api(), "mock");
    const rows = await screen.findAllByRole("button", { name: /numbers available/ });
    const first = rows[0];
    if (!first) throw new Error("no shops");
    await userEvent.click(first);
    const sheet = await screen.findByTestId("shop-sheet");
    expect(sheet).toHaveTextContent(/Phone numbers stay private/);
    expect(sheet).not.toHaveTextContent(/Demo 00000/);
    const way = within(sheet).getByRole("link", { name: "Directions" });
    expect(way.getAttribute("href")).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=26\.\d{3}%2C89\.\d{3}$/);
    expect(way).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(sheet).queryByRole("button", { name: /call/i })).toBeNull();
    const no = within(sheet).getAllByRole("button", { name: /^\d{2}[A-Z] \d{5}$/ })[0]!;
    const what = no.getAttribute("aria-label")!;
    await userEvent.click(no);
    await userEvent.click(within(sheet).getByTestId("ask-send"));
    expect(sheet).toHaveTextContent(`Is ${what} available?`);
    expect(within(sheet).queryByRole("button", { name: /call/i })).toBeNull();
    const ask = premiumStore().get().asks![0]!;
    act(() => answerAsk(ask.id, "yes"));
    expect(sheet).toHaveTextContent(`Yes, ${what} is available.`);
    expect(within(sheet).getAllByRole("button", { name: /call/i })).toHaveLength(2);
    // A no opens nothing.
    act(() => premiumStore().update((s) => ({ ...s, asks: [{ ...ask, reply: "no" }] })));
    expect(within(sheet).queryByRole("button", { name: /call/i })).toBeNull();
  });

  it("brings a customer's question to the seller, and keeping a number puts it on hold", async () => {
    const date = nextDrawDate("8pm", Date.now());
    const batch = { id: "m1", slot: "8pm" as const, code: "M5", perNumber: 5, drawDate: date, series: "78G", from: 100, to: 102, qty: 15, sold: [100] };
    premiumStore().update((s) => ({ ...s, role: "seller", seller: { ...s.seller, name: "Joy", batches: [batch] } }));
    renderApp("/premium/calls", api(), "mock");
    sendAsk({ id: "own", name: "Joy" }, batch, 101, "keep");
    sendAsk({ id: "own", name: "Joy" }, batch, 101, "have"); // the same number again: ignored
    const [msg] = await screen.findAllByTestId("msg");
    expect(msg).toHaveTextContent("Can you keep 78G 00101 for me?");
    await userEvent.click(within(msg!).getByRole("button", { name: "Yes, keep it" }));
    expect(msg).toHaveTextContent(/They can call you in the app now. It is on hold for them/);
    expect(premiumStore().get().asks).toMatchObject([{ n: 101, reply: "yes" }]);
    expect(premiumStore().get().seller.batches[0]!.holds).toMatchObject([{ n: 101, who: "App customer" }]);
    // Three waiting at most.
    premiumStore().update((s) => ({ ...s, asks: [] }));
    for (const n of [100, 101, 102, 103]) sendAsk({ id: "own", name: "Joy" }, batch, n, "have");
    expect(premiumStore().get().asks).toHaveLength(3);
  });

  it("keeps the call screen a demo that places no call", () => {
    render(<CallSheet name="Shop" subtitle="Lottery shop" onClose={() => undefined} />);
    expect(screen.getByTestId("call-screen")).toHaveTextContent(/no real call is made/);
  });
});
