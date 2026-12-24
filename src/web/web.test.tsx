import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiProvider } from "../api/context";
import { drawOf, makeResult, stubApi } from "../test/fixtures";
import { webRoutes } from "./routes";

vi.mock("../app/features", () => ({ RESULTS_ONLY: true }));
vi.stubGlobal("__APP_VERSION__", "1.0.0");
const result = makeResult({});

function open(path: string) {
  const api = stubApi({ draw: drawOf("published", result.draw_id), result }, { getLatestResults: async () => ({ data: [result] }) });
  render(
    <ApiProvider runtime={{ api, mode: "api", scenario: null, baseUrl: "https://results.example" }}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RouterProvider router={createMemoryRouter(webRoutes, { initialEntries: [path] })} /></QueryClientProvider>
    </ApiProvider>
  );
}
/** Settings are read when the modules load. */
async function withAds(env: Record<string, string>) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  vi.resetModules();
  return import("../components/AdSlot");
}
const scripts = () => document.querySelectorAll("script[data-ads]");

afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules(); scripts().forEach((s) => s.remove()); delete (window as { adsbygoogle?: unknown }).adsbygoogle; });

describe("website", () => {
  it("shows results with no ads until an ad account is set, and has no reminders or demo pages", async () => {
    open(`/draws/${result.draw_id}`);
    await screen.findByTestId("result-board");
    expect(screen.queryByText("Advertisement")).toBeNull();
    expect(scripts()).toHaveLength(0);
    cleanup();
    open("/about");
    await screen.findByRole("heading", { name: "About Dear Draw" });
    expect(screen.queryByText("Result reminders")).toBeNull();
    cleanup();
    open("/premium");
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
    cleanup();
    open("/privacy");
    expect(await screen.findByText(/shows no ads and sets no advertising cookies/)).toBeInTheDocument();
  });

  it("asks for one labelled ad, once, with this account", async () => {
    const { AdSlot } = await withAds({ VITE_ADSENSE_CLIENT: "ca-pub-1234567890123456", VITE_ADSENSE_SLOT: "42" });
    render(<MemoryRouter><AdSlot /><AdSlot /></MemoryRouter>);
    expect(screen.getAllByRole("complementary", { name: "Advertisement" })).toHaveLength(2);
    expect(scripts()).toHaveLength(1);
    expect((window as { adsbygoogle?: unknown[] }).adsbygoogle).toHaveLength(2);
    expect(document.querySelector("ins")).toHaveAttribute("data-ad-client", "ca-pub-1234567890123456");
  });

  it("stays off when only half the account is set", async () => {
    const { AdSlot } = await withAds({ VITE_ADSENSE_CLIENT: "ca-pub-1234567890123456", VITE_ADSENSE_SLOT: "" });
    const { container } = render(<MemoryRouter><AdSlot /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});
