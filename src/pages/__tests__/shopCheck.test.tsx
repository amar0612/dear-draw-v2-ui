import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHttpAccount } from "../../account/http";
import { resetSession, setSession } from "../../account/session";
import { createMockClient } from "../../api/mock/mockClient";
import { casesOf, enter, office, resetOffice, seenBy, undo } from "../../premium/admin/office";
import { answerCheck, isChecked, practiceDesk } from "../../premium/check/practice";
import { fromLngLat } from "../../premium/geo";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import { renderApp } from "../../test/render";

const seller = () => premiumStore().get().seller;
const LOC = fromLngLat(89.451, 26.324);
const DETAILS = { name: "Joy Lottery", owner_name: "Ravi Das", address: "Station Road", locality: "Dinhata", district: "Cooch Behar", state: "WB", pincode: "736135", lat: 26.324, lng: 89.451 };
const sent = async () => { await practiceDesk.save(DETAILS); await practiceDesk.photo("owner_photo", "data:,a", null); await practiceDesk.photo("shop_photo", "data:,b", { lat: 26.3241, lng: 89.451 }); await practiceDesk.send(); };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  resetPremiumStore(localStorage); resetOffice(); resetSession();
  premiumStore().update((s) => ({ ...s, role: "seller", seller: { ...s.seller, name: "Joy Lottery", loc: LOC, hasOpened: true } }));
});

describe("asking for the shop check", () => {
  it("takes details and two photos, and waits for the admin", async () => {
    renderApp("/premium/seller", createMockClient(), "mock");
    await userEvent.click(await screen.findByTestId("open-check"));
    const box = within(await screen.findByTestId("check-sheet"));
    await userEvent.type(await box.findByTestId("check-owner_name"), "Ravi 98000");
    await userEvent.click(box.getByTestId("check-next"));
    expect(box.getByRole("alert")).toHaveTextContent("without numbers");
    await userEvent.clear(box.getByTestId("check-owner_name"));
    for (const [id, v] of [["owner_name", "Ravi Das"], ["address", "Station Road"], ["locality", "Dinhata"], ["pincode", "736135"]] as const) await userEvent.type(box.getByTestId(`check-${id}`), v);
    await userEvent.click(box.getByTestId("check-next"));
    expect(await box.findByTestId("check-send")).toBeDisabled();
    for (const kind of ["owner_photo", "shop_photo"]) {
      await userEvent.click(await screen.findByTestId(`check-${kind}`));
      expect(await screen.findByText(/camera is blocked/)).toBeInTheDocument();
      await userEvent.click(screen.getByTestId("cam-sample"));
    }
    await userEvent.click(await screen.findByTestId("check-send"));
    expect(await screen.findByTestId("check-state")).toHaveTextContent("With the admin");
    expect(seller().check).toMatchObject({ stage: "waiting", details: { name: "Joy Lottery", pincode: "736135", lat: 26.324 } });
  });

  it("customers see the shop only once it is checked, and not after it moves", async () => {
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, sharing: true } }));
    expect(isChecked(seller())).toBe(false);
    await sent();
    expect(isChecked(seller())).toBe(false);
    answerCheck("approve");
    expect(isChecked(seller())).toBe(true);
    await expect(practiceDesk.save(DETAILS)).rejects.toMatchObject({ code: "already_checked" });
    premiumStore().update((s) => ({ ...s, seller: { ...s.seller, loc: { x: LOC.x + 1, y: LOC.y } } }));
    expect(isChecked(seller())).toBe(false);
    expect(await practiceDesk.save({ ...DETAILS, lat: 26.33 })).toMatchObject({ stage: "draft", owner_photo: true, shop_photo: false });
  });
});

describe("answering", () => {
  it("admin 1 sees the facts and asks for a correction; the seller reads why; the super admin can undo", async () => {
    await sent();
    enter("a1");
    renderApp("/settings/administration", createMockClient(), "mock");
    await userEvent.click(within((await screen.findByRole("heading", { name: "Check this new shop" })).closest("li") as HTMLElement).getByTestId("open-case"));
    const card = within(await screen.findByTestId("case-file"));
    expect(card.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(card.getByText("Ravi Das")).toBeInTheDocument();
    expect(card.getByAltText("The shop, sent by the seller")).toBeInTheDocument();
    expect(card.getByText(/Shop photo taken 11 m from the pin/)).toBeInTheDocument();
    await userEvent.click(card.getByTestId("ask-fix"));
    await userEvent.click(card.getByTestId("why-photo_unclear"));
    expect(await practiceDesk.mine()).toMatchObject({ stage: "asked", reason: "photo_unclear", shop_photo: true });
    expect(office().log[0]).toMatchObject({ act: "asked", reason: "A photo is not clear" });
    enter("super");
    expect(undo(office().log[0]?.id ?? "")).toBeNull();
    expect(seller().check?.stage).toBe("waiting");
    expect(seenBy(office(), casesOf(office(), seller(), [])).some((c) => c.dept === "verify" && !c.sample)).toBe(true);
  });
});

describe("the real service", () => {
  it("sends the photo as plain base64 and the answer with what was seen", async () => {
    setSession({ signedIn: true, access: "a", refresh: "r", until: Date.now() + 3600_000, device: { id: "d", secret: "s" } });
    const f = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ photo: "QUJD" }), { status: 200 })));
    const a = createHttpAccount({ api: "https://api.test", auth: "https://auth.test", key: "k", fetch: f as unknown as typeof fetch });
    await a.shop.photo("shop_photo", "data:image/jpeg;base64,QUJD", { lat: 26.3, lng: 89.4 });
    expect(await a.shop.picture("p1")).toBe("data:image/jpeg;base64,QUJD");
    await a.shop.decide({ ...DETAILS, id: "r1", sha256: "h", sent_at: "", own: false, notes: [], photos: [] }, "ask", "photo_unclear");
    const calls = f.mock.calls.map(([url, init]) => [url, JSON.parse(init.body as string) as Record<string, unknown>]);
    expect(calls).toEqual([
      ["https://api.test/v1/shop/check/photo", { device_id: "d", device_secret: "s", kind: "shop_photo", photo: "QUJD", lat: 26.3, lng: 89.4 }],
      ["https://api.test/v1/admin/shops/photo", { device_id: "d", device_secret: "s", photo_id: "p1" }],
      ["https://api.test/v1/admin/shops/decide", { device_id: "d", device_secret: "s", request_id: "r1", sha256: "h", answer: "ask", reason: "photo_unclear" }]
    ]);
  });
});
