import { readFileSync, readdirSync } from "node:fs";

// D13: Split D on the midnight-navy tile everywhere the brand appears.
const TOP = "M12 16H40A32 32 0 0 1 72 48H12Z";
const BOTTOM = "M28 54H88A32 32 0 0 1 56 86H28Z";

describe("brand assets (D13, Split D)", () => {
  it("the favicon uses the Split D geometry on the midnight-navy tile, and no retired Ring and D elements", () => {
    const svg = readFileSync("public/favicon.svg", "utf8");
    expect(svg).toContain(TOP);
    expect(svg).toContain(BOTTOM);
    expect(svg).toContain('fill="#0b1530"');
    expect(svg).not.toMatch(/circle|#d6b46c|#d4b26a|#62d3e6|#5fd4e6/i);
  });

  it("the component and the icon renderer share the favicon's geometry", () => {
    for (const file of ["src/components/BrandMark.tsx", "scripts/brand/render-icons.mjs"]) {
      const text = readFileSync(file, "utf8");
      expect(text).toContain(TOP);
      expect(text).toContain(BOTTOM);
    }
  });

  it("ships the app icons referenced by index.html", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain('href="/favicon.svg"');
    expect(html).toContain('href="/icons/apple-touch-icon.png"');
    expect(readdirSync("public/icons").sort()).toEqual(["apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]);
  });

  it("no source file still refers to the retired Ring and D mark", () => {
    const sources = ["src/components/BrandMark.tsx", "src/app/App.tsx", "index.html"].map((f) => readFileSync(f, "utf8")).join("\n");
    expect(sources).not.toMatch(/ring and d|<circle/i);
  });
});
