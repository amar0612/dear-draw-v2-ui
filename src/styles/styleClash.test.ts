import { describe, expect, it } from "vitest";

/**
 * Seller and shop pages load their styles when first opened, and the styles
 * stay loaded. A class name they share with a public page would then restyle
 * that page, so results could look wrong after a visit to the Seller desk.
 */
const css = import.meta.glob<string>("../**/*.css", { query: "?raw", import: "default", eager: true });
const code = import.meta.glob<string>("../**/*.tsx", { query: "?raw", import: "default", eager: true });
/** LedgerPage sits in pages/ but belongs to the premium side and loads the ledger styles itself. */
const isLate = (path: string) => /\/(premium|seller|ledger)\/|\/LedgerPage\.tsx$/.test(path);
const plain = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");

/** Every class list a selector needs to match: ".holds .btn" gives ["holds", "btn"]. */
function selectors(text: string): { sel: string; classes: string[] }[] {
  return [...plain(text).matchAll(/(?:^|[{}])\s*([^{}@;]+)\{/g)]
    .flatMap((m) => (m[1] ?? "").replace(/\([^()]*\)/g, "").split(","))
    .map((sel) => ({ sel: sel.trim(), classes: [...sel.matchAll(/\.([A-Za-z][\w-]*)/g)].map((c) => c[1] ?? "") }))
    .filter((x) => x.classes.length > 0);
}

describe("styles of pages loaded later", () => {
  const late = Object.entries(css).filter(([p]) => isLate(p));
  const publicCode = Object.entries(code).filter(([p]) => !isLate(p) && !/test\.tsx$/.test(p));

  it("reads the real style files", () => {
    expect(late.length).toBeGreaterThan(8);
    expect(late.every(([, t]) => t.length > 0)).toBe(true);
  });

  it("never use a class name that a public page uses", () => {
    const used = new Map<string, string>();
    for (const [path, text] of publicCode) {
      for (const attr of text.matchAll(/className=(?:"([^"]*)"|\{([^}]*(?:\$\{[^}]*\}[^}]*)*)\})/g)) {
        for (const word of (attr[1] ?? attr[2] ?? "").matchAll(/[A-Za-z][\w-]*/g)) used.set(word[0], path);
      }
    }
    const clashes = late.flatMap(([path, text]) => selectors(text).filter((x) => x.classes.every((c) => used.has(c))).map((x) => `${x.sel} in ${path} matches ${used.get(x.classes[0] ?? "")}`));
    expect(clashes).toEqual([]);
  });

  it("never redefine an animation", () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const [path, text] of Object.entries(css)) {
      for (const name of new Set([...plain(text).matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1] ?? ""))) {
        if (seen.has(name)) twice.push(`${name}: ${seen.get(name)} and ${path}`);
        seen.set(name, path);
      }
    }
    expect(twice).toEqual([]);
  });
});
