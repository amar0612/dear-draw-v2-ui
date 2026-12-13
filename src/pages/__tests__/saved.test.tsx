import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { Result } from "../../api/types";
import type { SavedNumber } from "../../domain/saved";
import { resetSavedStore, savedStore, toastStore } from "../../saved/store";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const NOW = new Date("2026-12-10T10:00:00Z"); // 15:30 IST, 8 PM is next

function result8pm(entries: string[]): Result {
  return makeResult({
    draw_id: "nl-dear-8pm:2026-12-10", draw_name: "Nagaland Dear 8 PM", scheduled_at: "2026-12-10T14:30:00Z",
    tiers: [{ id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] }, { id: "fifth", label: "5th prize", ordered: false, entries }]
  });
}
function item(over: Partial<SavedNumber> = {}): SavedNumber {
  return { id: "s1", value: "8148", draws: "nl-dear-8pm", duration: "next", savedAt: NOW.toISOString(), until: "2026-12-10T14:30:00.000Z", notified: [], ...over };
}
const api = (results: Result[]) => stubApi({ draw: drawOf("pending"), result: null }, { listResults: async () => ({ data: results, page: { limit: 100, next_cursor: null } }) });

beforeEach(() => {
  resetSavedStore();
  toastStore.show(null);
});

describe("saved numbers", () => {
  it("saves a number for the chosen draw and shows it waiting", async () => {
    renderApp("/saved", api([]), "mock", { clock: () => NOW });
    const form = await screen.findByTestId("save-form");
    await userEvent.type(within(form).getByRole("textbox"), "8148");
    await userEvent.click(await within(form).findByRole("button", { name: "Dear 8 PM" }));
    await userEvent.click(within(form).getByRole("button", { name: "Next draw" }));
    await userEvent.click(within(form).getByRole("button", { name: /save number/i }));
    const saved = await screen.findByTestId("saved-item");
    expect(saved).toHaveTextContent("8148");
    expect(saved).toHaveTextContent("Dear 8 PM · Next draw");
    expect(within(saved).getAllByTestId("tally-row").map((r) => r.dataset.kind)).toEqual(["waiting"]);
    expect(savedStore().getSnapshot()[0]).toMatchObject({ value: "8148", draws: "nl-dear-8pm", until: "2026-12-10T14:30:00.000Z" });
  });

  it("rejects too few digits", async () => {
    renderApp("/saved", api([]), "mock", { clock: () => NOW });
    const form = await screen.findByTestId("save-form");
    await userEvent.type(within(form).getByRole("textbox"), "81");
    await userEvent.click(within(form).getByRole("button", { name: /save number/i }));
    expect(within(form).getByRole("alert")).toHaveTextContent(/4 to 6 digits/);
    expect(savedStore().getSnapshot()).toEqual([]);
  });

  it("announces a hit once when the result comes in, on any page", async () => {
    savedStore().add(item({ draws: "both", duration: "2d", until: "2026-12-12T10:00:00.000Z" }));
    renderApp("/history", api([result8pm(["8148", "1000"])]), "mock", { clock: () => new Date("2026-12-10T15:00:00Z") });
    const toast = await screen.findByTestId("saved-toast");
    expect(toast).toHaveTextContent("Dear 8 PM: 1 saved number hit");
    expect(toast).toHaveTextContent("8148: HIT · 5th prize");
    expect(toast).toHaveTextContent("Synthetic data");
    await waitFor(() => expect(savedStore().getSnapshot()[0]?.notified).toEqual(["nl-dear-8pm:2026-12-10"]));
  });

  it("shows a miss with the entries within ±50 on the saved page", async () => {
    savedStore().add(item({ notified: ["nl-dear-8pm:2026-12-10"] }));
    renderApp("/saved", api([result8pm(["8120", "9000"])]), "mock", { clock: () => new Date("2026-12-10T15:00:00Z") });
    const row = await screen.findByTestId("tally-row");
    await waitFor(() => expect(row.dataset.kind).toBe("miss"));
    expect(row).toHaveTextContent("Not on this result");
    expect(row).toHaveTextContent("8120 (−28, 5th prize)");
    expect(row).not.toHaveTextContent("HIT"); // 67Z 98148 only shares the last digits
    expect(screen.queryByTestId("saved-toast")).toBeNull(); // already announced
  });

  it("deletes a number once its window is over and its draws have results", async () => {
    savedStore().add(item({ notified: ["nl-dear-8pm:2026-12-10"] }));
    renderApp("/saved", api([result8pm(["1"])]), "mock", { clock: () => new Date("2026-12-10T15:00:00Z") });
    await waitFor(() => expect(savedStore().getSnapshot()).toEqual([]));
    expect(await screen.findByText("No saved numbers")).toBeInTheDocument();
  });
});
