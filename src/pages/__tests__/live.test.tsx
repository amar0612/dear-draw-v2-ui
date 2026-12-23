import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiProvider } from "../../api/context";
import { createMockClient } from "../../api/mock/mockClient";
import { createMockRealtime } from "../../api/mock/mockRealtime";
import { MOCK_DEFINITIONS } from "../../api/mock/dataset";
import { routes } from "../../app/routes";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

afterEach(() => vi.useRealTimers());

describe("draw moment", () => {
  it("plays tiers from last to first, can skip, and closes on Escape", async () => {
    const result = makeResult();
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    await userEvent.click(await screen.findByRole("button", { name: /play draw moment/i }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading")).toHaveTextContent("Alpha tier"); // last tier first
    await userEvent.click(within(dialog).getByRole("button", { name: /skip to 1st prize/i }));
    expect(within(dialog).getByRole("heading")).toHaveTextContent("1st prize");
    expect(within(dialog).getByTestId("moment-headline")).toHaveTextContent("11Q 22222");
    expect(within(dialog).getByText(/not a real lottery result/i)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("never gives the 1st prize away early, and leaves unlit lanterns blank", async () => {
    const result = makeResult({
      tiers: [
        { id: "first", label: "1st prize", ordered: false, entries: ["37Y 81111"] },
        { id: "consolation", label: "Consolation", ordered: false, entries: ["81111"] },
        { id: "second", label: "2nd prize", ordered: false, entries: ["10734", "26620"] }
      ]
    });
    renderApp(`/draws/${result.draw_id}`, stubApi({ draw: drawOf("published"), result }));
    await userEvent.click(await screen.findByRole("button", { name: /play draw moment/i }));
    const show = screen.getByTestId("draw-moment");
    expect(within(show).getByRole("heading")).toHaveTextContent("2nd prize");
    expect(show).not.toHaveTextContent("81111");
    expect(within(show).queryByText("Consolation")).toBeNull();
    await userEvent.click(within(show).getByRole("button", { name: /skip to 1st prize/i }));
    expect(show.querySelector(".prize-row__chars")?.textContent).toBe("");
    await userEvent.click(within(show).getByRole("button", { name: /show it now/i }));
    expect(show.querySelector(".prize-row__chars")).toHaveTextContent("37Y81111");
    expect(show).toHaveTextContent("Consolation 81111");
  });

  it("is not offered for a draw that is not published", async () => {
    renderApp("/draws/nl-dear-1pm:2026-12-09", stubApi({ draw: drawOf("under_review"), result: makeResult() }));
    await screen.findByTestId("draw-state-panel");
    expect(screen.queryByRole("button", { name: /play draw moment/i })).toBeNull();
  });

  it("opens by itself when a realtime push publishes today's draw", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T14:29:50Z"), shouldAdvanceTime: true }); // 7:59:50 pm IST
    const clock = () => new Date();
    const runtime = {
      api: createMockClient({ latencyMs: 0, now: clock, publishDelayMs: 5_000 }),
      mode: "mock" as const,
      scenario: "live" as const,
      baseUrl: null,
      clock,
      realtime: createMockRealtime({ definitions: MOCK_DEFINITIONS, clock, publishDelayMs: 5_000 })
    };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <ApiProvider runtime={runtime}>
        <QueryClientProvider client={qc}>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/"] })} />
        </QueryClientProvider>
      </ApiProvider>
    );
    const card = await screen.findByTestId("spotlight-nl-dear-8pm");
    await within(card).findByTestId("countdown");
    expect(screen.getByTestId("update-mode")).toHaveTextContent(/realtime push/);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16_000);
    });
    await waitFor(() => expect(screen.getByTestId("draw-moment")).toBeInTheDocument());
    expect(within(card).getByTestId("headline-number")).toBeInTheDocument();
  });
});

describe("number search", () => {
  it("normalises input and opens the history page", async () => {
    const { router } = renderApp("/insights", createMockClient({ latencyMs: 0 }));
    await userEvent.type(screen.getByLabelText("Look up a number"), " 67z  98148 ");
    await userEvent.click(screen.getByRole("button", { name: "Look up" }));
    expect(router.state.location.pathname).toBe("/numbers/67Z%2098148");
  });

  it("rejects input that is not an entry", async () => {
    const { router } = renderApp("/insights", createMockClient({ latencyMs: 0 }));
    await userEvent.type(screen.getByLabelText("Look up a number"), "12-34");
    await userEvent.click(screen.getByRole("button", { name: "Look up" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/use digits/i);
    expect(router.state.location.pathname).toBe("/insights");
  });
});

describe("insights", () => {
  it("walks the history, shows patterns and the independence note", async () => {
    renderApp("/insights?range=all", createMockClient({ latencyMs: 0 }));
    expect(screen.getByTestId("independence-note")).toHaveTextContent(/every draw is independent/i);
    await waitFor(() => expect(screen.getByTestId("insights-coverage")).not.toHaveTextContent(/scanning/i));
    expect(screen.getByTestId("insights-coverage")).toHaveTextContent(/published results from/);
    expect(screen.queryByRole("img", { name: /heat grid/i })).toBeNull();
    expect(screen.getByText("Most frequent 4-digit entries")).toBeInTheDocument();
    expect(screen.getByTestId("repeat-count")).toBeInTheDocument();

    // Choosing a star reads out that number's own record.
    const star = screen.getAllByRole("button", { name: /appeared \d+ times/ })[2] as HTMLElement;
    const [, entry, count] = /^(\d{4}), appeared (\d+) times$/.exec(star.getAttribute("aria-label") ?? "") ?? [];
    await userEvent.click(star);
    expect(star).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("star-readout")).toHaveTextContent(`${entry}appeared ${count} times`);
    expect(screen.getByRole("link", { name: "See its full history" })).toHaveAttribute("href", `/numbers/${entry}`);
  });
});
