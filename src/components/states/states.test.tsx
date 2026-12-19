import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nextProvider } from "react-i18next";
import type { ReactElement } from "react";
import { i18n } from "../../i18n";
import {
  EmptyState,
  ErrorState,
  ExpiredState,
  LoadingState,
  NotAvailableState,
  OfflineState,
  PermissionDeniedState,
  ReadOnlyNotice,
  StaleNotice,
  ValidationErrorState
} from "./ScreenState";

const wrap = (ui: ReactElement) => render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);

describe("screen states", () => {
  it("loading is announced and busy", () => {
    wrap(<LoadingState />);
    const region = screen.getByTestId("state-loading");
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveTextContent("Loading");
  });

  it("error offers a retry that calls back", async () => {
    let retried = 0;
    wrap(<ErrorState onRetry={() => { retried++; }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retried).toBe(1);
  });

  it("error without a retry handler shows no button", () => {
    wrap(<ErrorState />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["state-empty", <EmptyState key="e" />, "Nothing here yet"],
    ["state-offline", <OfflineState key="o" />, "You are offline"],
    ["state-not-available", <NotAvailableState key="n" />, "Not available yet"],
    ["state-permission-denied", <PermissionDeniedState key="p" />, "No access"],
    ["state-validation", <ValidationErrorState key="v" />, "Please check the highlighted fields"],
    ["state-expired", <ExpiredState key="x" />, "No longer available"],
    ["notice-stale", <StaleNotice key="s" />, "may be out of date"],
    ["notice-read-only", <ReadOnlyNotice key="r" />, "Read-only"]
  ] as const)("%s renders its message", (testId, ui, text) => {
    wrap(ui);
    expect(screen.getByTestId(testId)).toHaveTextContent(text);
  });
});
