import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { drawOf, makeResult, stubApi } from "../../test/fixtures";
import { renderApp } from "../../test/render";

const result = makeResult({
  tiers: [
    { id: "first", label: "1st prize", ordered: false, entries: ["67Z 98148"] },
    { id: "fifth", label: "5th prize", ordered: false, entries: ["8190", "0003"] }
  ]
});
const open = async () => {
  renderApp("/", stubApi({ draw: drawOf("published"), result }, { getLatestResults: async () => ({ data: [result] }) }));
  return screen.findByTestId("scratch");
};
const check = async (card: HTMLElement, number: string) => {
  await userEvent.type(within(card).getByLabelText("Your ticket number"), number);
  await userEvent.click(within(card).getByRole("button", { name: "Check" }));
};

describe("homepage number check", () => {
  it("keeps the answer hidden until revealed, then links to the matching result", async () => {
    const card = await open();
    await check(card, "67z 98148");
    expect(within(card).queryByRole("link", { name: /1st prize/ })).toBeNull();
    expect(within(card).getByRole("status")).toBeEmptyDOMElement();
    await userEvent.click(within(card).getByRole("button", { name: "Reveal without scratching" }));
    expect(within(card).getByRole("link", { name: /1st prize/ })).toHaveAttribute("href", expect.stringContaining("hl=8148"));
    expect(within(card).getByRole("status")).toHaveTextContent(/67Z 98148 is on: 1st prize/);
  });

  it("asks to compare the series when only the digits match the 1st prize", async () => {
    const card = await open();
    await check(card, "98148");
    await userEvent.click(within(card).getByRole("button", { name: "Reveal without scratching" }));
    expect(within(card).getByText(/Check the series/)).toBeInTheDocument();
  });

  it("does not call a different series a match, and says nothing about close numbers", async () => {
    const card = await open();
    await check(card, "11A 98148");
    await userEvent.click(within(card).getByRole("button", { name: "Reveal without scratching" }));
    expect(within(card).getByRole("status")).toHaveTextContent("11A 98148 is not on the latest results.");
    expect(card).not.toHaveTextContent(/near|close|almost/i);
  });

  it("asks for all five digits", async () => {
    const card = await open();
    await check(card, "8148");
    expect(within(card).getByRole("alert")).toHaveTextContent(/5 digits/);
    expect(within(card).queryByTestId("foil")).toBeNull();
  });
});
