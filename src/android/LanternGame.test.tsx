import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GAME_MS, LanternGame } from "./LanternGame";

beforeEach(() => { vi.useFakeTimers(); window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const lanterns = () => screen.queryAllByRole("button", { name: "Lantern" });

it("counts each lantern once, ends after 30 seconds and keeps the best score", () => {
  render(<LanternGame />);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  wait(3000);
  const [a, b] = lanterns();
  fireEvent.pointerDown(a!); fireEvent.click(a!);
  fireEvent.pointerDown(b!);
  expect(screen.getByTestId("score")).toHaveTextContent("2");
  wait(GAME_MS);
  expect(lanterns()).toHaveLength(0);
  expect(screen.getByRole("status")).toHaveTextContent("2");
  expect(screen.getByTestId("best")).toHaveTextContent("2");

  // A worse round leaves the best score alone.
  fireEvent.click(screen.getByRole("button", { name: "Play again" }));
  expect(screen.getByTestId("score")).toHaveTextContent("0");
  wait(GAME_MS + 200);
  expect(screen.getByTestId("best")).toHaveTextContent("2");
});

it("removes lanterns that float away, and stops when the page is left", () => {
  const { unmount } = render(<LanternGame />);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  wait(200);
  fireEvent.animationEnd(lanterns()[0]!);
  expect(lanterns()).toHaveLength(0);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it("says plainly that there is nothing to win", () => {
  render(<LanternGame />);
  expect(screen.getByText(/nothing to win/i)).toBeInTheDocument();
});
