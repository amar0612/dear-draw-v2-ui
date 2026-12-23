import { cleanup, screen, waitFor, within } from "@testing-library/react";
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

  it("shows a published result with its tiers in contract order, without source details", async () => {
    const result = makeResult();
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    const board = await screen.findByTestId("result-board");
    const headings = within(board).getAllByRole("heading").map((h) => h.textContent);
    expect(headings).toEqual(["1st prize", "Zeta tier", "Alpha tier"]);
    const zeta = within(board).getByRole("heading", { name: "Zeta tier" }).closest("section")!;
    expect(within(zeta).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["19999", "21111"]); // positions shown: ordered tier
    expect(screen.queryByText("Test Source One")).toBeNull();
    expect(screen.queryByText(/provenance|where this result comes from|how results work/i)).toBeNull();
  });

  it("says when a result is provisional, and shows the green tick only when it is verified", async () => {
    const result = makeResult({ verification: "provisional" });
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    await screen.findByTestId("result-board");
    expect(screen.getByTestId("provisional")).toHaveTextContent("Provisional. This result may still change.");
    expect(screen.queryByTestId("verified")).toBeNull();
    cleanup();
    const base = makeResult({ verification: "verified" });
    const ok = { ...base, provenance: { ...base.provenance, verification_level: "official_document" as const } };
    renderApp(`/draws/${ok.draw_id}`, stubApi({ draw: drawOf("published"), result: ok }));
    await screen.findByTestId("result-board");
    expect(screen.queryByTestId("provisional")).toBeNull();
    expect(screen.getByTestId("verified")).toHaveTextContent("Verified: matches the official Gazette");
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
    // 8 PM is still ahead at 15:30 IST: a countdown, never numbers.
    expect(await within(pm8).findByTestId("countdown")).toHaveAccessibleName(/8:00\s?pm/i);
    expect(within(pm8).queryByTestId("headline-number")).toBeNull();
    const pm1 = screen.getByTestId("spotlight-nl-dear-1pm");
    expect(await within(pm1).findByTestId("headline-number")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows a ticker of published headline numbers, with the duplicate loop hidden from assistive tech", async () => {
    const result = makeResult({ verification: "provisional" });
    renderApp("/", stubApi({ draw: drawOf("published"), result }, { listResults: async () => ({ data: [result], page: { limit: 12, next_cursor: null } }) }));
    const ticker = await screen.findByTestId("ticker");
    await waitFor(() => expect(ticker.querySelectorAll(".ticker__item").length).toBeGreaterThan(0));
    const sets = ticker.querySelectorAll(".ticker__set");
    expect(sets).toHaveLength(2);
    expect(sets[1]).toHaveAttribute("aria-hidden", "true");
    expect(within(sets[0] as HTMLElement).getAllByText("11Q 22222").length).toBeGreaterThan(0);
    expect(within(sets[0] as HTMLElement).queryByText("Verified")).toBeNull();
  });

  it("shows a neutral unavailable state when the service is down", async () => {
    renderApp("/", createMockClient({ latencyMs: 0, scenario: "unavailable" }));
    expect((await screen.findAllByText("Results service unavailable")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Service unavailable\./)).toBeNull(); // raw API message is not shown
  });

  it("does not label API-mode data as synthetic", async () => {
    renderApp("/saved", stubApi({ draw: drawOf("pending"), result: null }), "api");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByTestId("mock-banner")).toBeNull();
  });
});

describe("search on a result sheet", () => {
  const sheet = makeResult({
    tiers: [
      { id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] },
      { id: "second", label: "2nd prize", ordered: false, entries: ["12345", "98100"] },
      { id: "fifth", label: "5th prize", ordered: false, entries: ["8190", "0003"] }
    ]
  });

  async function openSearch() {
    renderApp(`/draws/${sheet.draw_id}`, stubApi({ draw: drawOf("published"), result: sheet }));
    await userEvent.click(await screen.findByTestId("sheet-search-open"));
    return screen.getByTestId("sheet-search");
  }

  it("keeps the keyboard up while the page behind refreshes, and puts it away after a search", async () => {
    const dialog = await openSearch();
    const box = within(dialog).getByRole("textbox");
    const moved = vi.fn();
    box.addEventListener("blur", moved);
    await userEvent.type(box, "98");
    await new Promise((r) => setTimeout(r, 1200)); // the page's clock ticks every second
    expect(moved).not.toHaveBeenCalled();
    expect(box).toHaveFocus();
    await userEvent.type(box, "100{Enter}");
    expect(box).not.toHaveFocus();
  });

  it("shows a crowned Hit badge for the 1st prize", async () => {
    const dialog = await openSearch();
    await userEvent.type(within(dialog).getByRole("textbox"), "67Z 98148{Enter}");
    const hits = await within(dialog).findByTestId("sheet-search-hits");
    expect(hits).toHaveTextContent("Hit");
    expect(hits).toHaveTextContent("1st prize");
    expect(hits.querySelector(".hit-badge--crown")).not.toBeNull();
    expect(within(dialog).queryByTestId("sheet-search-near")).toBeNull();
  });

  it("lists entries within ±50, nearest first, when the number is not on the sheet", async () => {
    const dialog = await openSearch();
    await userEvent.type(within(dialog).getByRole("textbox"), "98140{Enter}");
    expect(await within(dialog).findByTestId("sheet-search-miss")).toHaveTextContent("98140 is not on this result");
    const rows = within(within(dialog).getByTestId("sheet-search-near")).getAllByRole("button");
    expect(rows.map((r) => r.textContent)).toEqual(["1st prize67Z 98148+8", "2nd prize98100−40", "5th prize8190+50"]);
  });

  it("asks for 4 to 6 digits", async () => {
    const dialog = await openSearch();
    await userEvent.type(within(dialog).getByRole("textbox"), "12{Enter}");
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/4 to 6 digits/);
  });

  it("is not offered for a draw without published numbers", async () => {
    renderApp(`/draws/${sheet.draw_id}`, stubApi({ draw: drawOf("under_review"), result: sheet }));
    await screen.findByTestId("draw-state-panel");
    expect(screen.queryByTestId("sheet-search-open")).toBeNull();
  });
});

describe("history archive", () => {
  it("loads the month for the calendar, follows next_cursor, and lists the chosen day", async () => {
    const a = makeResult({ draw_id: "nl-dear-8pm:2026-11-09", draw_date: "2026-11-09" });
    const b = makeResult({ draw_id: "nl-dear-8pm:2026-11-08", draw_date: "2026-11-08" });
    const listResults = vi.fn(async (q?: { cursor?: string }) =>
      q?.cursor === "opaque_TOKEN-1"
        ? { data: [b], page: { limit: 100, next_cursor: null } }
        : { data: [a], page: { limit: 100, next_cursor: "opaque_TOKEN-1" } }
    );
    renderApp("/history?definition=nl-dear-8pm&month=2026-11&day=2026-11-09", stubApi({ draw: drawOf("pending"), result: null }, { listResults }));
    await waitFor(() => expect(listResults).toHaveBeenCalledTimes(2));
    expect(listResults.mock.calls.map((c) => c[0])).toEqual([
      { limit: 100, definition: "nl-dear-8pm", from: "2026-11-01", to: "2026-11-30" },
      { limit: 100, definition: "nl-dear-8pm", from: "2026-11-01", to: "2026-11-30", cursor: "opaque_TOKEN-1" }
    ]);
    expect(await screen.findAllByTestId("result-row")).toHaveLength(1);
    expect(screen.getAllByTestId("calendar-day")).toHaveLength(30);
    await userEvent.click(screen.getAllByTestId("calendar-day")[7]!); // 8 November
    await waitFor(() => expect(screen.getByRole("heading", { level: 2, name: /8 Nov/i })).toBeInTheDocument());
    expect(screen.getAllByTestId("result-row")).toHaveLength(1);
  });

  it("shows an empty day", async () => {
    renderApp("/history?month=2026-11&day=2026-11-05", createMockClient({ latencyMs: 0, scenario: "empty" }));
    expect(await screen.findByText("No published results on this day")).toBeInTheDocument();
  });

  it("checks a number from the archive", async () => {
    renderApp("/history", stubApi({ draw: drawOf("pending"), result: null }));
    await userEvent.type(screen.getByRole("textbox", { name: "Check a number" }), "42590");
    await userEvent.click(screen.getByRole("button", { name: /find every date it won/i }));
    expect(await screen.findByTestId("scan-coverage")).toBeInTheDocument();
  });
});

describe("draw tabs", () => {
  it("shows the full sheet for the chosen date with previous and next days", async () => {
    const result = makeResult();
    renderApp(`/results/nl-dear-1pm?date=2026-12-09`, stubApi({ draw: drawOf("published"), result }));
    await screen.findByTestId("result-board");
    expect(screen.getByRole("link", { name: /previous day/i })).toHaveAttribute("href", "/results/nl-dear-1pm?date=2026-12-08");
    expect(screen.getByRole("link", { name: /next day/i })).toHaveAttribute("href", "/results/nl-dear-1pm?date=2026-12-10");
  });
});

describe("number history", () => {
  it("leaves entries with no earlier wins as plain text", async () => {
    const result = makeResult();
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    const board = await screen.findByTestId("result-board");
    await waitFor(() => expect(screen.getByTestId("warmth-legend")).not.toHaveTextContent(/reading history/i));
    expect(within(board).queryAllByRole("button", { name: /show past wins/i })).toHaveLength(0);
    expect(within(board).getByText("3333")).toBeInTheDocument();
  });

  it("lists exact appearances with tier, draw and time, walking all pages", async () => {
    const a = makeResult({ draw_id: "nl-dear-8pm:2026-12-09", draw_name: "Nagaland Dear 8 PM", scheduled_at: "2026-12-09T14:30:00Z", verification: "verified" });
    const b = makeResult({
      draw_id: "nl-dear-1pm:2026-12-01",
      tiers: [
        { id: "first", label: "1st prize", ordered: false, entries: ["10A 33330"] },
        { id: "fifth", label: "5th prize", ordered: false, entries: ["0001", "3333"] }
      ]
    });
    const listResults = vi.fn(async (q?: { cursor?: string }) =>
      q?.cursor ? { data: [b], page: { limit: 100, next_cursor: null } } : { data: [a], page: { limit: 100, next_cursor: "c1" } }
    );
    renderApp("/numbers/3333", stubApi({ draw: drawOf("pending"), result: null }, { listResults }));
    await waitFor(() => expect(screen.getAllByTestId("hit-row")).toHaveLength(1));
    expect(screen.getByTestId("scan-coverage")).toHaveTextContent(/older results exist/i);
    await userEvent.click(screen.getByRole("button", { name: /search 100 older results/i }));
    await waitFor(() => expect(screen.getAllByTestId("hit-row")).toHaveLength(2));
    const rows = screen.getAllByTestId("hit-row");
    expect(rows[0]).toHaveTextContent("Alpha tier");
    expect(rows[0]).toHaveTextContent(/Nagaland Dear 8 PM · 8:00\s?pm IST/i);
    expect(rows[1]).toHaveTextContent("5th prize"); // "33330" in the 1st prize is not an exact match
    const gaps = screen.getAllByTestId("hit-gap").map((g) => g.textContent);
    expect(gaps).toEqual(["Came after 8 days without a hit", "First hit in the searched results"]);
    expect(screen.getByText("Longest gap").nextSibling).toHaveTextContent("8 days");
    expect(screen.getByTestId("hit-count")).toHaveTextContent("2");
    expect(listResults.mock.calls.map((c) => c[0])).toEqual([{ limit: 100 }, { limit: 100, cursor: "c1" }]);
    expect(screen.getByTestId("scan-coverage")).toHaveTextContent(/every published result/i);
  });

  it("rejects a malformed entry without scanning", async () => {
    const api = stubApi({ draw: drawOf("pending"), result: null });
    const spy = vi.spyOn(api, "listResults");
    renderApp("/numbers/abc%3Cx", api);
    expect(await screen.findByText("Unknown number")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});
