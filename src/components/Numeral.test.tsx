import { render, screen } from "@testing-library/react";
import { Numeral } from "./Numeral";

describe("Numeral", () => {
  it("shows the number exactly as supplied and is never machine-translated", () => {
    render(<Numeral value="00X 00000" />);
    const el = screen.getByText("00X 00000");
    expect(el.textContent).toBe("00X 00000");
    expect(el.getAttribute("translate")).toBe("no");
  });
});
