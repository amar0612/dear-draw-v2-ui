import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiProvider } from "../../api/context";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { SheetChecks } from "./SheetChecks";

const row = (draw_id: string, outcome: string, tries: number) => ({ draw_id, outcome, tries, online_at: null, missing_at: null, checked_at: "2026-12-25T02:15:00Z" });
function show(draws: unknown[], next = new Date(Date.now() + 3_600_000).toISOString()) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ schema: 1, checked_at: "2026-12-25T02:15:00Z", next_check_at: next, draws }))));
  const api = stubApi({ draw: drawOf("published"), result: makeResult({}) });
  render(<ApiProvider runtime={{ api, mode: "api", scenario: null, baseUrl: null }}><QueryClientProvider client={new QueryClient()}><SheetChecks url="https://files.example/v1/checks.json" /></QueryClientProvider></ApiProvider>);
}

describe("official sheet check on the admin page", () => {
  it("reports a missing sheet only after two tries, and differing numbers at once", async () => {
    show([row("nl-dear-8pm:2026-12-24", "MISMATCH", 1), row("sk-dear-6pm:2026-12-23", "not_published_yet", 2), row("sk-dear-6pm:2026-12-24", "not_published_yet", 1), row("nl-dear-1pm:2026-12-24", "verified", 1)]);
    expect((await screen.findAllByRole("listitem")).map((x) => x.textContent)).toEqual([expect.stringMatching(/8 PM.*Numbers differ.*Tried 1 time\./), expect.stringMatching(/6 PM.*not found\. Tried 2 times\./)]);
    expect(screen.getByText(/Waiting for a second look: Dear 6 PM/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("says so when nothing needs the admin, and when the checks have stopped", async () => {
    show([row("nl-dear-1pm:2026-12-24", "verified", 1)], "2020-12-25T19:47:00Z");
    expect(await screen.findByText("Nothing needs you.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("has not run since");
  });
});
