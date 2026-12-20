import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe("home bulletin", () => {
  it("replaces the ring countdown with one card of draw slides and My tickets today", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-09T04:00:00Z"), shouldAdvanceTime: true }); // 9:30 am IST
    renderApp("/", stubApi({ draw: drawOf("pending"), result: null } as never));
    const bul = await screen.findByTestId("bulletin");
    expect(within(bul).getByRole("heading", { name: "Today's bulletin" })).toBeInTheDocument();
    expect(within(bul).getByTestId("bul-nl-dear-1pm")).toHaveTextContent("Next");
    expect(within(bul).getByTestId("bul-mine")).toHaveTextContent("No tickets added for today yet.");
    expect(within(bul).getAllByRole("button", { name: /^Show / })).toHaveLength(4);
    expect(screen.queryByText(/The result appears here automatically/)).toBeNull();
  });

  it("checks a ticket against recent results with the prize rules", async () => {
    const result = makeResult({
      tiers: [
        { id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] },
        { id: "third", label: "3rd prize", ordered: false, entries: ["4321"] }
      ]
    });
    renderApp("/", stubApi({ draw: drawOf("published"), result }, { listResults: async () => ({ data: [result], page: { limit: 12, next_cursor: null } }) }));
    const form = await screen.findByTestId("check-ticket");
    const input = within(form).getByRole("textbox", { name: "Ticket number" });
    const out = within(form).getByTestId("check-out");

    await userEvent.type(input, "8148");
    await userEvent.click(within(form).getByRole("button", { name: "Check" }));
    expect(out).toHaveTextContent("Enter a 5-digit number");

    await userEvent.clear(input);
    await userEvent.type(input, "67z 98148");
    await userEvent.click(within(form).getByRole("button", { name: "Check" }));
    expect(await within(out).findByText(/Won ₹1,00,00,000 · 1st prize/)).toBeInTheDocument();
    expect(out).toHaveTextContent("Result not yet verified");

    await userEvent.clear(input);
    await userEvent.type(input, "11111");
    await userEvent.click(within(form).getByRole("button", { name: "Check" }));
    expect(out).toHaveTextContent("No prize for 11111 in these draws.");
  });
});
