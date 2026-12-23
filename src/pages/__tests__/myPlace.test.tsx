import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { toLngLat } from "../../premium/geo";
import { premiumStore, resetPremiumStore } from "../../premium/store";
import { DEMO_HOME } from "../../premium/world";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

type Ok = (p: { coords: { longitude: number; latitude: number } }) => void;
let found: Ok, failed: (e: { code: number }) => void;
const watchPosition = vi.fn((ok: Ok, no: (e: { code: number }) => void) => { found = ok; failed = no; return 7; });
const clearWatch = vi.fn();
const stand = (x: number, y: number) => act(() => { const [longitude, latitude] = toLngLat({ x, y }); found({ coords: { longitude, latitude } }); });

beforeEach(() => {
  localStorage.clear();
  resetPremiumStore(localStorage);
  watchPosition.mockClear(); clearWatch.mockClear();
  Object.defineProperty(navigator, "geolocation", { value: { watchPosition, clearWatch }, configurable: true });
});
afterAll(() => { Reflect.deleteProperty(navigator, "geolocation"); });

const turnOn = async () => {
  const app = renderApp("/premium/explore", stubApi({ draw: drawOf("published"), result: makeResult() }), "mock");
  await userEvent.click(await screen.findByRole("button", { name: "Use my location" }));
  await vi.waitFor(() => expect(watchPosition).toHaveBeenCalled());
  return app;
};

describe("the customer's place on the map", () => {
  it("follows the phone, cannot be moved by hand, and stops when the page is left", async () => {
    const app = await turnOn();
    await stand(DEMO_HOME.x, DEMO_HOME.y);
    expect(await screen.findByText("Shops you can see")).toBeInTheDocument();
    expect(screen.getByTestId("place-chip")).toHaveTextContent("Your live location");
    expect(screen.queryByText(/Move me/)).toBeNull();
    await stand(DEMO_HOME.x + 1, DEMO_HOME.y);
    expect(premiumStore().get().customer.home?.x).toBeCloseTo(DEMO_HOME.x + 1, 3);
    app.unmount();
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it("keeps shops shut after an impossible jump", async () => {
    await turnOn();
    await stand(DEMO_HOME.x, DEMO_HOME.y);
    await stand(DEMO_HOME.x - 60, DEMO_HOME.y);
    expect(await screen.findByText("That was a very fast trip")).toBeInTheDocument();
    expect(screen.queryByText("Shops you can see")).toBeNull();
    expect(within(screen.getByTestId("locate-card")).queryByRole("button")).toBeNull();
  });

  it("says what to do when location is refused, and offers the fixed demo place", async () => {
    await turnOn();
    act(() => failed({ code: 1 }));
    expect(await screen.findByText("Location is blocked")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Use the demo location/ }));
    expect(await screen.findByTestId("place-chip")).toHaveTextContent("Demo location");
    expect(premiumStore().get().customer.home).toEqual(DEMO_HOME);
    await userEvent.click(screen.getByTestId("place-chip"));
    expect(await screen.findByRole("button", { name: "Use my location" })).toBeInTheDocument();
  });

  it("says so when the page around the app has switched GPS off, and does not blame the phone", async () => {
    Object.defineProperty(document, "featurePolicy", { value: { allowsFeature: (f: string) => f !== "geolocation" }, configurable: true });
    try {
      renderApp("/premium/explore", stubApi({ draw: drawOf("published"), result: makeResult() }), "mock");
      await userEvent.click(await screen.findByRole("button", { name: "Use my location" }));
      expect(await screen.findByText("GPS is off in this preview")).toBeInTheDocument();
      expect(watchPosition).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: /Use the demo location/ })).toBeInTheDocument();
    } finally { Reflect.deleteProperty(document, "featurePolicy"); }
  });

  it("asks the phone again after the app was closed, and drops a place moved by hand", () => {
    localStorage.setItem("dd.premium.v1", JSON.stringify({ version: 1, role: null, area: "cooch-behar-district", seller: { name: "", phone: "", loc: null, sharing: false, batches: [] }, customer: { home: { x: 2, y: 2 }, unlocked: {}, passUntil: null } }));
    resetPremiumStore(localStorage);
    expect(premiumStore().get().customer.home).toBeNull();
  });
});
