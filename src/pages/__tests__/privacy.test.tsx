import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

describe("privacy and credit in Settings", () => {
  it("credits Sambad in its own wording and opens the policy, which says there are no ads until there are", async () => {
    const result = makeResult({});
    renderApp("/settings", stubApi({ draw: drawOf("published", result.draw_id), result }));
    expect(await screen.findByRole("link", { name: "Results data: Sambad.com API" })).toHaveAttribute("href", "https://sambad.com");
    await userEvent.click(screen.getByRole("link", { name: /^Privacy/ }));
    expect(await screen.findByRole("heading", { name: "Privacy" })).toBeInTheDocument();
    expect(screen.getByText(/shows no ads and sets no advertising cookies/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "hello@evalixon.com" })).toBeInTheDocument();
  });
});
