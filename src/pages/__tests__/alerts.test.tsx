import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createMockClient } from "../../api/mock/mockClient";
import type { AlertsClient } from "../../push/alerts";
import { renderApp } from "../../test/render";

function fakeAlerts(over: Partial<AlertsClient> = {}): AlertsClient {
  let topics: string[] = [];
  return {
    demo: true,
    availability: () => "ready",
    current: async () => topics,
    enable: vi.fn(async (t: string[]) => (topics = t)),
    disable: vi.fn(async () => void (topics = [])),
    ...over
  };
}

const api = () => createMockClient({ latencyMs: 0, now: () => new Date("2026-12-10T10:00:00Z") });

describe("result alerts panel", () => {
  it("turns alerts on for the chosen draws and off again", async () => {
    const alerts = fakeAlerts();
    renderApp("/about", api(), "mock", { alerts });
    await userEvent.click(screen.getByRole("button", { name: /result alerts: off/i }));
    const panel = await screen.findByTestId("alerts-panel");
    expect(within(panel).getByTestId("alerts-demo")).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("checkbox", { name: "Dear 1 PM" }));
    await userEvent.click(within(panel).getByRole("button", { name: "Turn on alerts" }));
    expect(alerts.enable).toHaveBeenCalledWith(["nl-dear-6pm", "nl-dear-8pm"]);
    expect(await within(panel).findByTestId("alerts-status")).toHaveTextContent(/on for this browser/i);
    await userEvent.click(within(panel).getByRole("button", { name: "Turn off" }));
    expect(alerts.disable).toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("alerts-panel")).toBeNull();
  });

  it("tells iPhone users to add the app to the Home Screen", async () => {
    renderApp("/about", api(), "mock", { alerts: fakeAlerts({ availability: () => "ios-install" }) });
    await userEvent.click(screen.getByRole("button", { name: /result alerts: off/i }));
    expect(await screen.findByTestId("alerts-ios")).toHaveTextContent(/add to home screen/i);
    expect(screen.queryByRole("button", { name: "Turn on alerts" })).toBeNull();
  });

  it("says alerts are not available when no alert service is configured", async () => {
    renderApp("/about", api(), "api", { alerts: null });
    await userEvent.click(screen.getByRole("button", { name: /result alerts: off/i }));
    expect(await screen.findByTestId("alerts-unavailable")).toBeInTheDocument();
  });
});
