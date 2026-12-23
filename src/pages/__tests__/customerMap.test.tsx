import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { DemoMap } from "../../premium/components/DemoMap";
import type { Zone } from "../../premium/zones";
import { DEMO_HOME, type Shop } from "../../premium/world";
import { renderApp } from "../../test/render";

const zones: Zone[] = [{ id: "z1", x: 0, y: 0, size: 100, shopCount: 3 } as Zone];
const shop = { id: "s1", name: "Star Point", phone: "", loc: DEMO_HOME, updatedMinutesAgo: 1, batches: [] } as Shop;
const span = (el: Element) => Number(el.getAttribute("viewBox")?.split(" ")[2]);
const finger = (el: Element, type: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number, clientY = 200) => fireEvent[type](el, { pointerId, clientX, clientY, pointerType: "touch", button: 0 });

function open(more: Partial<Parameters<typeof DemoMap>[0]> = {}) {
  const onSelectShop = vi.fn();
  const onSelectZone = vi.fn();
  render(<DemoMap label="Map" shops={[{ shop, visible: true, left: 4 }]} zones={zones} home={null} focus={DEMO_HOME} unlocked={new Set()} statePass={false} onSelectShop={onSelectShop} onSelectZone={onSelectZone} {...more} />);
  return { map: screen.getByRole("img", { name: "Map" }), onSelectShop, onSelectZone };
}

describe("touching the map", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("zooms with two fingers in both directions, and a pinch never opens anything", () => {
    const { map, onSelectShop, onSelectZone } = open();
    const start = span(map);
    finger(map, "pointerDown", 1, 180);
    finger(map, "pointerDown", 2, 220);
    finger(map, "pointerMove", 1, 160);
    finger(map, "pointerMove", 2, 240);
    expect(span(map)).toBeCloseTo(start / 2, 3);
    finger(map, "pointerMove", 1, 190);
    finger(map, "pointerMove", 2, 210);
    expect(span(map)).toBeCloseTo(start * 2, 3);
    finger(map, "pointerUp", 1, 190);
    finger(map, "pointerUp", 2, 210);
    vi.advanceTimersByTime(1000);
    expect(onSelectShop).not.toHaveBeenCalled();
    expect(onSelectZone).not.toHaveBeenCalled();
  });

  it("moves with one finger, keeping the zoom", () => {
    const { map } = open();
    const before = map.getAttribute("viewBox");
    finger(map, "pointerDown", 1, 200);
    finger(map, "pointerMove", 1, 150);
    finger(map, "pointerUp", 1, 150);
    expect(map.getAttribute("viewBox")).not.toBe(before);
    expect(span(map)).toBe(Number(before?.split(" ")[2]));
  });

  it("opens a tapped shop with its click and a tapped zone after a moment", () => {
    const { map, onSelectShop, onSelectZone } = open();
    const pin = screen.getByRole("button", { name: "Star Point" });
    finger(pin, "pointerDown", 1, 200);
    finger(pin, "pointerUp", 1, 200);
    // Not yet: the click still to come would close the pop-up again.
    expect(onSelectShop).not.toHaveBeenCalled();
    fireEvent.click(pin);
    expect(onSelectShop).toHaveBeenCalledExactlyOnceWith("s1");
    vi.advanceTimersByTime(1000);
    expect(onSelectShop).toHaveBeenCalledTimes(1);
    // A long press sends no click.
    finger(pin, "pointerDown", 1, 200);
    finger(pin, "pointerUp", 1, 200);
    vi.advanceTimersByTime(500);
    expect(onSelectShop).toHaveBeenCalledTimes(2);
    const zone = map.querySelector("[data-zone]");
    if (!zone) throw new Error("no zone");
    const tap = () => { finger(zone, "pointerDown", 1, 120); finger(zone, "pointerUp", 1, 120); };
    tap();
    expect(onSelectZone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(onSelectZone).toHaveBeenCalledTimes(1);
  });
});

describe("the customer's header", () => {
  it("holds the map and the ledger in place of the public pages' shops", async () => {
    renderApp("/premium/explore", createMockClient(), "mock");
    await screen.findByTestId("find-input");
    const top = document.querySelector<HTMLElement>("header.topbar");
    if (!top) throw new Error("no header");
    expect(within(top).getByRole("link", { name: "Find tickets" })).toHaveAttribute("href", "/premium/explore");
    expect(within(top).getByRole("link", { name: "My ledger" })).toHaveAttribute("href", "/premium/ledger");
    expect(within(top).getByRole("button", { name: /menu/i })).toBeInTheDocument();
    expect(within(top).queryByText("Shops")).toBeNull();
  });
});
