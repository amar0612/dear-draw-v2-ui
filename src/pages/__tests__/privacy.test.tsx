import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

describe("privacy and credit in Settings", () => {
  it("credits Sambad in its own wording and opens a policy that covers ads", async () => {
    const result = makeResult({});
    renderApp("/settings", stubApi({ draw: drawOf("published", result.draw_id), result }));
    expect(await screen.findByRole("link", { name: "Results data: Sambad.com API" })).toHaveAttribute("href", "https://sambad.com");
    await userEvent.click(screen.getByRole("link", { name: /^Privacy/ }));
    expect(await screen.findByRole("heading", { name: "Privacy" })).toBeInTheDocument();
    expect(screen.getByText(/Google and its partners may use cookies/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "hello@evalixon.com" })).toBeInTheDocument();
  });
});
