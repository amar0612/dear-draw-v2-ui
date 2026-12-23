import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const result = makeResult();
const page = (path: string, state: "published" | "under_review" = "published") =>
  renderApp(path, stubApi({ draw: drawOf(state), result }, { listResults: async () => ({ data: [result], page: { limit: 100, next_cursor: null } }) }));

describe("draw page scene", () => {
  it("shows the headline number on the ticket only once the draw is published", async () => {
    page("/results/nl-dear-1pm?date=2026-12-09");
    expect(await screen.findByTestId("stage-number")).toHaveTextContent("11Q 22222");
  });

  it("shows no ticket for a draw under review", async () => {
    page("/results/nl-dear-1pm?date=2026-12-09", "under_review");
    await screen.findByTestId("draw-state-panel");
    expect(screen.queryByTestId("stage-number")).toBeNull();
  });

  it("steps a day on a sideways swipe, and answers a touch without moving", async () => {
    const { router } = page("/results/nl-dear-1pm?date=2026-12-09");
    const stage = (await screen.findByTestId("stage-number")).closest("header") as HTMLElement;
    const at = () => router.state.location.search;
    fireEvent.pointerDown(stage, { clientX: 100, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 101, clientY: 101 });
    expect(screen.getAllByTestId("spark")).toHaveLength(1);
    expect(at()).toBe("?date=2026-12-09");
    fireEvent.pointerDown(stage, { clientX: 100, clientY: 100 });
    fireEvent.pointerUp(stage, { clientX: 220, clientY: 110 });
    await waitFor(() => expect(at()).toBe("?date=2026-12-08"));
  });

  it("lists the days around the chosen one with their published numbers", async () => {
    page("/results/nl-dear-1pm?date=2026-12-09");
    const rail = await screen.findByRole("navigation", { name: "Recent days" });
    await waitFor(() => expect(within(rail).getByRole("link", { name: /9 Dec.*1st prize 11Q 22222/ })).toHaveAttribute("aria-current", "date"));
    expect(within(rail).getAllByRole("link")).toHaveLength(14);
  });
});

describe("archive train", () => {
  it("opens on the newest day with a result, and filters from the coaches", async () => {
    const { router } = page("/history?month=2026-12");
    expect(await screen.findByRole("heading", { level: 2, name: /9 Dec/ })).toBeInTheDocument();
    const train = screen.getByRole("group", { name: "Draw" });
    expect(within(train).getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(within(train).getByRole("button", { name: "6 PM" }));
    expect(router.state.location.search).toContain("definition=sk-dear-6pm");
    await userEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(router.state.location.search).toContain("month=2026-11");
  });
});
