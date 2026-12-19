import { render, screen } from "@testing-library/react";
import { App } from "./App";

describe("App scaffold", () => {
  it("renders the landmarks and a text wordmark", () => {
    render(<App />);
    expect(screen.getByRole("banner")).toHaveTextContent("Dear Draw");
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Dear Draw" })).toBeInTheDocument();
  });

  it("does not present any result data", () => {
    const { container } = render(<App />);
    // A ticket-shaped string (e.g. "84H 76357") must not appear in the scaffold.
    expect(container.textContent).not.toMatch(/\b\d{2}[A-Z] \d{5}\b/);
  });
});
