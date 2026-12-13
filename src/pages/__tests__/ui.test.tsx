import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import { ApiError } from "../../api/errors";
import { DRAW_STATES } from "../../api/types";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const FIXED = new Date("2026-12-10T10:00:00Z");

describe("draw page", () => {
  it.each(DRAW_STATES.filter((s) => s !== "published"))("shows no numbers for a %s draw, even if the response carries a result", async (state) => {
    const leaked = makeResult();
    renderApp(`/draws/${leaked.draw_id}`, stubApi({ draw: drawOf(state), result: leaked }));
    const panel = await screen.findByTestId("draw-state-panel");
    expect(panel).toHaveAttribute("data-state", state);
    expect(screen.queryByTestId("result-board")).toBeNull();
    expect(document.body.textContent).not.toContain("11Q 22222");
    expect(document.body.textContent).not.toContain("9999");
  });

  it("shows a published result with its tiers in contract order and its provenance", async () => {
    const result = makeResult();
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    const board = await screen.findByTestId("result-board");
    const headings = within(board).getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["1st prize", "Zeta tier", "Alpha tier"]);
    const zeta = within(board).getByRole("heading", { name: "Zeta tier" }).closest("section")!;
    expect(within(zeta).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["19999", "21111"]); // positions shown: ordered tier
    expect(screen.getByText("Test Source One")).toBeInTheDocument();
    expect(screen.getByText(/1 from sources not currently approved/)).toBeInTheDocument();
  });

  it("shows provisional results as provisional and never as verified", async () => {
    const result = makeResult({ verification: "provisional" });
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    await screen.findByTestId("result-board");
    expect(document.querySelectorAll('[data-verification="provisional"]').length).toBeGreaterThan(0);
    expect(document.querySelector('[data-verification="verified"]')).toBeNull();
  });

  it("shows nothing for a published draw whose result is missing", async () => {
    renderApp("/draws/nl-dear-1pm:2026-12-09", stubApi({ draw: drawOf("published"), result: null }));
    expect(await screen.findByTestId("draw-state-panel")).toHaveAttribute("data-state", "inconsistent");
    expect(screen.queryByTestId("result-board")).toBeNull();
  });

  it("explains a draw with no record", async () => {
    const api = stubApi({ draw: drawOf("pending"), result: null }, { getDraw: async () => { throw new ApiError("not_found", 404, "not_found", "Unknown draw."); } });
    renderApp("/draws/nl-dear-1pm:2026-12-09", api);
    expect(await screen.findByText("No record for this draw")).toBeInTheDocument();
  });

  it("rejects a malformed draw id without calling the API", async () => {
    const api = stubApi({ draw: drawOf("pending"), result: null });
    const spy = vi.spyOn(api, "getDraw");
    renderApp("/draws/not-a-draw", api);
    expect(await screen.findByText("Check your filters")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("dashboard", () => {
  it("labels mock data and shows today's states from the synthetic API", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: FIXED });
    renderApp("/", createMockClient({ latencyMs: 0, now: () => FIXED }));
    expect(screen.getByTestId("mock-banner")).toHaveTextContent(/not a real lottery result/);
    const pm8 = await screen.findByTestId("spotlight-nl-dear-8pm");
    await waitFor(() => expect(within(pm8).getByTestId("draw-state-panel")).toHaveAttribute("data-state", "pending"));
    expect(within(pm8).queryByTestId("headline-number")).toBeNull();
    const pm1 = screen.getByTestId("spotlight-nl-dear-1pm");
    expect(await within(pm1).findByTestId("headline-number")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows a neutral unavailable state when the service is down", async () => {
    renderApp("/", createMockClient({ latencyMs: 0, scenario: "unavailable" }));
    expect((await screen.findAllByText("Results service unavailable")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Service unavailable\./)).toBeNull(); // raw API message is not shown
  });

  it("does not label API-mode data as synthetic", async () => {
    renderApp("/about", stubApi({ draw: drawOf("pending"), result: null }), "api");
    await screen.findByText("How results work", { selector: "h1" });
    expect(screen.queryByTestId("mock-banner")).toBeNull();
  });
});

describe("history explorer", () => {
  it("passes next_cursor back unchanged with the same filters and stops at null", async () => {
    const page1 = makeResult({ draw_id: "nl-dear-8pm:2026-12-09" });
    const page2 = makeResult({ draw_id: "nl-dear-8pm:2026-12-08" });
    const listResults = vi.fn(async (q?: { cursor?: string }) =>
      q?.cursor === "opaque_TOKEN-1"
        ? { data: [page2], page: { limit: 20, next_cursor: null } }
        : { data: [page1], page: { limit: 20, next_cursor: "opaque_TOKEN-1" } }
    );
    const api = stubApi({ draw: drawOf("pending"), result: null }, { listResults });
    renderApp("/history?definition=nl-dear-8pm&from=2026-12-01&to=2026-12-09", api);
    await screen.findAllByTestId("result-row");
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(screen.getAllByTestId("result-row")).toHaveLength(2));
    expect(listResults.mock.calls.map((c) => c[0])).toEqual([
      { limit: 20, definition: "nl-dear-8pm", from: "2026-12-01", to: "2026-12-09" },
      { limit: 20, definition: "nl-dear-8pm", from: "2026-12-01", to: "2026-12-09", cursor: "opaque_TOKEN-1" }
    ]);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(screen.getByText("End of results.")).toBeInTheDocument();
  });

  it("validates dates before calling the API", async () => {
    const api = stubApi({ draw: drawOf("pending"), result: null });
    const spy = vi.spyOn(api, "listResults");
    renderApp("/history?from=2026-12-09&to=2026-12-01", api);
    expect(await screen.findByText("Check your filters")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("shows an empty state", async () => {
    renderApp("/history", createMockClient({ latencyMs: 0, scenario: "empty" }));
    expect(await screen.findByText("No published results match")).toBeInTheDocument();
  });
});
