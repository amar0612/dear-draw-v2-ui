import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const answer = (now: number, visits: number, again = 180) => ({ now, visits, today: 1, since: "2026-12-25", again });
async function open(reply: () => Promise<Response>) {
  vi.resetModules();
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(reply);
  vi.stubGlobal("fetch", fetch);
  const { startVisitors } = await import("./visitors");
  const { VisitorLine } = await import("./VisitorLine");
  startVisitors("https://count.example/v1/visitors");
  render(<VisitorLine />);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  return fetch;
}
const ok = (a: object) => async () => new Response(JSON.stringify(a));
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); vi.unstubAllGlobals(); });

describe("visitor line", () => {
  it("shows both numbers once they are big enough, and counts the browser once a day", async () => {
    const first = await open(ok(answer(24, 12480)));
    expect(await screen.findByText("24 viewing now")).toBeInTheDocument();
    expect(screen.getByText("12,480 visits")).toBeInTheDocument();
    expect(first.mock.calls[0]?.[1]?.body).toMatch(/^[0-9a-f-]{36} first$/);
    cleanup();
    const again = await open(ok(answer(24, 12480)));
    // Same tab, same viewer: a refresh does not add one.
    expect(`${String(again.mock.calls[0]?.[1]?.body)} first`).toBe(first.mock.calls[0]?.[1]?.body);
  });
  it("hides each number below its minimum", async () => {
    await open(ok(answer(9, 1000)));
    expect(await screen.findByText("1,000 visits")).toBeInTheDocument();
    expect(screen.queryByText(/viewing now/)).toBeNull();
  });
  it("shows nothing when the counter fails, and stops for the day when told to", async () => {
    await open(async () => { throw new Error("down"); });
    expect(screen.queryByTestId("visitors")).toBeNull();
    cleanup();
    await open(ok(answer(50, 5000, 0)));
    await waitFor(() => expect(localStorage.getItem("dd.visit.stop")).toMatch(/^\d{4}-/));
  });
});
