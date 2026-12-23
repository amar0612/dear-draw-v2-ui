import { expect, it } from "vitest";
import { pdfOf } from "./pdf";

it("writes a PDF whose table of contents points at every object", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const bytes = pdfOf([{ jpeg, width: 10, height: 20 }, { jpeg, width: 10, height: 20 }]);
  const text = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text).toContain("/Count 2 /Kids [3 0 R 6 0 R]");
  const start = Number(/startxref\n(\d+)/.exec(text)?.[1]);
  expect(text.slice(start, start + 4)).toBe("xref");
  const at = [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  expect(at).toHaveLength(8);
  at.forEach((o, i) => expect(text.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
});
