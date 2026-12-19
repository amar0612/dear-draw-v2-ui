import { render, screen } from "@testing-library/react";
import { BrandMark, SPLIT_D_BOTTOM, SPLIT_D_TOP } from "./BrandMark";

describe("BrandMark (Split D, D13)", () => {
  it("draws the Split D geometry in the current colour", () => {
    const { container } = render(<BrandMark />);
    const paths = [...container.querySelectorAll("path")];
    expect(paths.map((p) => p.getAttribute("d"))).toEqual([SPLIT_D_TOP, SPLIT_D_BOTTOM]);
    expect(paths.every((p) => p.getAttribute("fill") === "currentColor")).toBe(true);
  });

  it("is decorative next to the visible name, and named when standing alone", () => {
    const { container, rerender } = render(<BrandMark />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    rerender(<BrandMark title="Dear Draw" />);
    expect(screen.getByRole("img", { name: "Dear Draw" })).toBeInTheDocument();
  });
});
