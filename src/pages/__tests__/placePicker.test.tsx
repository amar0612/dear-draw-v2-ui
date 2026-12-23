import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { toLngLat } from "../../premium/geo";
import { premiumStore } from "../../premium/store";
import { TOWNS } from "../../premium/world";
import { renderApp } from "../../test/render";

type Ok = (p: { coords: { latitude: number; longitude: number } }) => void;
type No = (e: { code: number }) => void;
function location(answer: (ok: Ok, no: No) => void) {
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: answer } });
}
const loc = () => premiumStore().get().seller.loc;

beforeEach(() => {
  localStorage.clear();
  premiumStore().update((s) => ({ ...s, seller: { ...s.seller, name: "Test shop", loc: null, batches: [], sharing: false } }));
});
afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "geolocation");
});

async function openPicker() {
  renderApp("/premium/seller", createMockClient(), "mock");
  await userEvent.click(await within(await screen.findByTestId("setup")).findByRole("button", { name: "Open the map" }));
  return screen.findByTestId("place-picker");
}

describe("putting the shop on the map", () => {
  it("opens the map straight from the step and saves the phone's location only after confirming", async () => {
    const town = TOWNS[1];
    if (!town) throw new Error("no town");
    const [longitude, latitude] = toLngLat(town.loc);
    location((ok) => ok({ coords: { latitude, longitude } }));
    const picker = await openPicker();
    expect(within(picker).getByRole("button", { name: "Tap the map first" })).toBeDisabled();
    await userEvent.click(within(picker).getByTestId("use-my-location"));
    expect(loc()).toBeNull();
    await userEvent.click(await within(picker).findByRole("button", { name: "Put my shop here" }));
    expect(loc()?.x).toBeCloseTo(town.loc.x, 3);
    expect(screen.queryByTestId("place-picker")).toBeNull();
    expect(screen.getAllByText(/In Dinhata/).length).toBeGreaterThan(0);
  });

  it("stops waiting when the phone never answers, and ignores a late answer", async () => {
    let late: Ok = () => {};
    location((ok) => { late = ok; });
    const picker = await openPicker();
    vi.useFakeTimers();
    fireEvent.click(within(picker).getByTestId("use-my-location"));
    expect(within(picker).getByTestId("use-my-location")).toBeDisabled();
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(within(picker).getByTestId("use-my-location")).toBeEnabled();
    expect(within(picker).getByRole("status")).toHaveTextContent("Choose your town, then tap the map.");
    act(() => late({ coords: { latitude: 26.3, longitude: 89.4 } }));
    expect(within(picker).getByRole("button", { name: "Tap the map first" })).toBeDisabled();
  });

  it("explains a blocked location", async () => {
    location((_ok, no) => no({ code: 1 }));
    const picker = await openPicker();
    await userEvent.click(within(picker).getByTestId("use-my-location"));
    expect(within(picker).getByRole("status")).toHaveTextContent("Location is blocked");
  });
});

describe("header menu", () => {
  it("says what each button is for, changes language and opens alerts", async () => {
    renderApp("/", createMockClient(), "mock");
    await userEvent.click(await screen.findByTestId("top-menu"));
    const menu = await screen.findByTestId("top-guide");
    expect(menu).toHaveTextContent("Tickets near you");
    expect(menu).toHaveTextContent("Practice data");
    await userEvent.click(within(menu).getByRole("button", { name: "हिन्दी" }));
    expect(menu).toHaveTextContent("आपके पास के टिकट");
    await userEvent.click(within(menu).getByRole("button", { name: "English" }));
    await userEvent.click(within(menu).getByRole("button", { name: /Result alerts/ }));
    expect(await screen.findByTestId("alerts-panel")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByTestId("top-guide")).toBeNull());
  });
});
