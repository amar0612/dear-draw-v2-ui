import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { replayMock, stubFetch } from "../../test/scenarios/http";
import { createServices } from "../services";
import { App } from "./App";

const mock = () => createServices({ dataMode: "mock" });
const mockRetailer = () => createServices({ dataMode: "mock" }, { allowMock: true, requested: "mock-retailer" });
const nav = () => screen.getByTestId("primary-nav");

describe("Customer shell", () => {
  it("opens on Discover with the five approved tabs in order", async () => {
    render(<App services={mock()} initialPath="/" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Discover" })).toBeInTheDocument();
    expect(within(nav()).getAllByRole("link").map((a) => a.textContent)).toEqual(["Discover", "My Tickets", "Insights", "Alerts", "Profile"]);
    expect(within(nav()).getByRole("link", { name: "Discover" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("banner")).toHaveTextContent("Dear Draw");
    expect(screen.getByRole("navigation", { name: "Customer navigation" })).toBeInTheDocument();
  });

  it.each(["/", "/tickets", "/insights", "/alerts", "/profile", "/nowhere"])("shows the Synthetic data banner on %s in mock mode", async (path) => {
    render(<App services={mock()} initialPath={path} />);
    const banner = await screen.findByRole("complementary", { name: "Synthetic data" });
    expect(banner).toHaveTextContent("not real draw results and not today's results");
    expect(within(banner).queryByRole("button")).toBeNull(); // cannot be dismissed
  });

  it("My Tickets has the Results and Your tickets sections, with nothing invented", async () => {
    render(<App services={mock()} initialPath="/tickets" />);
    expect(await screen.findByRole("heading", { level: 2, name: "Results" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Your tickets" })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b\d{2}[A-Z] \d{5}\b|₹/);
  });

  it("Profile has display settings, How results work and the data source", async () => {
    render(<App services={mock()} initialPath="/profile" />);
    expect(await screen.findByRole("group", { name: "Theme" })).toBeInTheDocument();
    const how = screen.getByTestId("how-results-work");
    for (const label of ["Verified", "Provisional · Unverified", "Being checked", "Unknown status", "Mock fixture", "Awaiting result", "Missing", "Cancelled"]) {
      expect(within(how).getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByTestId("data-source")).toHaveTextContent("Mock fixtures (synthetic)");
  });

  it("shows no mode switch for the anonymous session", async () => {
    render(<App services={mock()} initialPath="/profile" />);
    await screen.findByRole("heading", { level: 1, name: "Profile" });
    expect(screen.queryByTestId("mode-switch")).toBeNull();
    expect(screen.queryByTestId("mock-session-notice")).toBeNull();
  });

  it("unknown paths show not found inside the shell", async () => {
    render(<App services={mock()} initialPath="/nowhere" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(nav()).toBeInTheDocument();
  });
});

describe("data modes", () => {
  it("API mode without a host: no banner, no mock data, a service notice", async () => {
    render(<App services={createServices({ dataMode: "api" })} initialPath="/profile" />);
    expect(await screen.findByTestId("service-unconfigured")).toBeInTheDocument();
    expect(screen.queryByTestId("synthetic-data-banner")).toBeNull();
    expect(screen.getByTestId("data-source")).toHaveAttribute("data-origin", "none");
  });

  it("API mode with a healthy host: no banner and no notices", async () => {
    const { fetch, calls } = stubFetch(replayMock);
    render(<App services={createServices({ dataMode: "api", apiBaseUrl: "https://api.example.invalid", fetch })} initialPath="/" />);
    await waitFor(() => { expect(calls.some((c) => c.url.endsWith("/v1/health"))).toBe(true); });
    await screen.findByRole("heading", { level: 1, name: "Discover" });
    expect(screen.queryByTestId("synthetic-data-banner")).toBeNull();
    expect(screen.queryByTestId(/^service-/)).toBeNull();
  });

  it("mock unavailable scenario: banner and the unavailable notice", async () => {
    render(<App services={createServices({ dataMode: "mock", mockScenario: "unavailable" })} initialPath="/" />);
    expect(await screen.findByTestId("service-unavailable")).toBeInTheDocument();
    expect(screen.getByTestId("synthetic-data-banner")).toBeInTheDocument();
  });
});

describe("Retailer experience", () => {
  it("without the retailer capability it is not available and the retailer code is not loaded", async () => {
    render(<App services={mock()} initialPath="/retailer/stock" />);
    expect(await screen.findByRole("heading", { level: 1, name: "Retailer tools are not available" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Customer navigation" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Retailer navigation" })).toBeNull();
  });

  it("with the labelled mock session: retailer tabs, disabled branch selector, labels and banner", async () => {
    render(<App services={mockRetailer()} initialPath="/retailer" />);
    const retailerNav = await screen.findByRole("navigation", { name: "Retailer navigation" });
    expect(within(retailerNav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Home", "My Shops", "Stock", "Accounts", "Profile"]);
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(screen.getByTestId("branch-selector")).toBeDisabled();
    expect(screen.getByTestId("mock-session-notice")).toHaveTextContent("Mock session");
    expect(screen.getByTestId("synthetic-data-banner")).toBeInTheDocument();
    expect(screen.getByRole("banner")).toHaveTextContent("Dear Draw Retailer");
  });

  it("the mode switch moves between experiences", async () => {
    const user = userEvent.setup();
    render(<App services={mockRetailer()} initialPath="/" />);
    await user.click(await screen.findByRole("link", { name: "Switch to the Retailer experience" }));
    expect(await screen.findByRole("navigation", { name: "Retailer navigation" })).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Switch to the Customer experience" }));
    expect(await screen.findByRole("navigation", { name: "Customer navigation" })).toBeInTheDocument();
  });

  it("navigating moves focus to the new page heading and updates the title", async () => {
    const user = userEvent.setup();
    render(<App services={mock()} initialPath="/" />);
    await screen.findByRole("heading", { level: 1, name: "Discover" });
    await user.click(within(nav()).getByRole("link", { name: "Alerts" }));
    const h1 = await screen.findByRole("heading", { level: 1, name: "Alerts" });
    await waitFor(() => { expect(h1).toHaveFocus(); });
    expect(document.title).toBe("Alerts · Dear Draw");
  });
});
