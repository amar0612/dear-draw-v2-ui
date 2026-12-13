import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const tiers = (first: string, last: string[]) => [
  { id: "first", label: "1st prize", ordered: false, entries: [first] },
  { id: "fifth", label: "5th prize", ordered: false, entries: last }
];

const old = makeResult({ draw_id: "nl-dear-8pm:2026-12-01", draw_name: "Nagaland Dear 8 PM", scheduled_at: "2026-12-01T14:30:00Z", verification: "verified", tiers: tiers("10A 98148", ["5555"]) });
const mid = makeResult({ draw_id: "nl-dear-1pm:2026-12-05", scheduled_at: "2026-12-05T07:30:00Z", tiers: tiers("20B 00001", ["8148", "5555"]) });
const current = makeResult({ draw_id: "nl-dear-1pm:2026-12-09", scheduled_at: "2026-12-09T07:30:00Z", tiers: tiers("30C 77777", ["8148", "5555", "2468"]) });

function api() {
  return stubApi(
    { draw: drawOf("published", current.draw_id), result: current },
    { listResults: async () => ({ data: [current, mid, old], page: { limit: 100, next_cursor: null } }) }
  );
}

describe("warm numbers and past-wins pop-up", () => {
  it("colours entries by past wins and gives a past 1st prize a fire border", async () => {
    renderApp(`/draws/${current.draw_id}`, api());
    const board = await screen.findByTestId("result-board");
    const fire = await within(board).findByRole("button", { name: /^8148: won 2 times before, including 1st prize/ });
    expect(fire).toHaveAttribute("data-fire", "true");
    expect(fire.className).toContain("is-fire");
    const warm = within(board).getByRole("button", { name: /^5555: won 2 times before\. Show/ });
    expect(warm).not.toHaveAttribute("data-fire");
    expect(Number(warm.dataset.heat)).toBeGreaterThan(0);
    // No earlier win: plain text, not a button.
    expect(within(board).queryByRole("button", { name: /2468/ })).toBeNull();
  });

  it("opens past wins and each row opens that day's full result sheet with the number highlighted", async () => {
    const { router } = renderApp(`/draws/${current.draw_id}`, api());
    const board = await screen.findByTestId("result-board");
    await userEvent.click(await within(board).findByRole("button", { name: /^8148:/ }));
    const popup = await screen.findByTestId("hit-popup");
    expect(within(popup).getByTestId("hit-popup-summary")).toHaveTextContent(/appeared 2 times before this draw · highest: 1st prize/);
    const rows = within(popup).getAllByTestId("hit-popup-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("5th prize");
    expect(rows[1]).toHaveTextContent("1st prize");
    expect(rows[1]).toHaveTextContent("10A 98148");
    expect(rows[1]).toHaveTextContent(/Dear 8 PM · 8:00\s?pm IST/i);
    expect(rows[1]).toHaveAttribute("href", `/draws/${encodeURIComponent(old.draw_id)}?hl=8148`);

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("hit-popup")).toBeNull();

    await userEvent.click(within(board).getByRole("button", { name: /^8148:/ }));
    await userEvent.click(within(await screen.findByTestId("hit-popup")).getAllByTestId("hit-popup-row")[1]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/draws/${encodeURIComponent(old.draw_id)}`));
    expect(router.state.location.search).toBe("?hl=8148");
    expect(screen.queryByTestId("hit-popup")).toBeNull();
  });

  it("highlights the matching entries on the opened sheet", async () => {
    const detail = { draw: drawOf("published", old.draw_id), result: old };
    renderApp(`/draws/${old.draw_id}?hl=8148`, stubApi(detail, { listResults: async () => ({ data: [current, mid, old], page: { limit: 100, next_cursor: null } }) }));
    const board = await screen.findByTestId("result-board");
    await waitFor(() => expect(board.querySelectorAll(".is-highlight")).toHaveLength(1));
    expect(board.querySelector(".is-highlight")).toHaveTextContent("10A 98148");
  });
});
