import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const scripts = () => document.querySelectorAll("script[data-ads]");
/** The ad settings are read when the module loads. */
async function show(env: Record<string, string>) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  vi.resetModules();
  const { AdSlot } = await import("./AdSlot");
  // The same fresh copy of the router as the component uses.
  const { MemoryRouter: Router } = await import("react-router") as { MemoryRouter: typeof MemoryRouter };
  return render(<Router><AdSlot /><AdSlot /></Router>).container;
}
afterEach(() => { cleanup(); vi.unstubAllEnvs(); scripts().forEach((s) => s.remove()); delete (window as { adsbygoogle?: unknown }).adsbygoogle; });

describe("AdSlot", () => {
  it("shows and downloads nothing until both the account and the ad unit are set", async () => {
    expect(await show({})).toBeEmptyDOMElement();
    cleanup();
    expect(await show({ VITE_ADSENSE_CLIENT: "ca-pub-1234567890123456", VITE_ADSENSE_SLOT: "" })).toBeEmptyDOMElement();
    expect(scripts()).toHaveLength(0);
  });

  it("shows labelled ads for this account and loads Google's script once", async () => {
    await show({ VITE_ADSENSE_CLIENT: "ca-pub-1234567890123456", VITE_ADSENSE_SLOT: "42" });
    expect(screen.getAllByRole("complementary", { name: "Advertisement" })).toHaveLength(2);
    expect(scripts()).toHaveLength(1);
    expect((window as { adsbygoogle?: unknown[] }).adsbygoogle).toHaveLength(2);
    expect(document.querySelector("ins")).toHaveAttribute("data-ad-client", "ca-pub-1234567890123456");
  });

  it("waits for repeated taps on pages people explore, and only appears when the page changes", async () => {
    vi.stubEnv("VITE_ADS_PREVIEW", "1");
    vi.resetModules();
    const { AdSlot } = await import("./AdSlot");
    const { Link, MemoryRouter: Router } = await import("react-router");
    render(<Router><Link to="/?month=1">Earlier</Link><button>Tap</button><AdSlot after={4} /></Router>);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByText("Earlier"));
    expect(screen.queryByTestId("ad-preview")).toBeNull();
    fireEvent.click(screen.getByText("Tap"));
    expect(screen.queryByTestId("ad-preview")).toBeNull();
    fireEvent.click(screen.getByText("Earlier"));
    expect(screen.getByTestId("ad-preview")).toBeInTheDocument();
  });
});
