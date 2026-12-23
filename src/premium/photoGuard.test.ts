// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkPhoto, photoKind } from "./photoGuard";

const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const png = (w: number, h: number) => bytes([0x89], "PNG\r\n", [0x1a, 0x0a, 0, 0, 0, 13], "IHDR", [w >>> 24, (w >> 16) & 255, (w >> 8) & 255, w & 255, h >>> 24, (h >> 16) & 255, (h >> 8) & 255, h & 255, 8, 2]);
const jpeg = (w: number, h: number) => bytes([0xff, 0xd8, 0xff, 0xe1, 0, 6, 1, 2, 3, 4, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 1, 1]);
const file = (b: Uint8Array, type = "image/jpeg") => new Blob([b as BlobPart], { type });

describe("a chosen photo", () => {
  it("passes real photos, by their bytes, and labels them itself", async () => {
    expect(photoKind(jpeg(3000, 4000))).toEqual({ type: "image/jpeg", w: 3000, h: 4000 });
    expect(photoKind(png(1080, 2340))).toEqual({ type: "image/png", w: 1080, h: 2340 });
    expect(photoKind(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8X", [10, 0, 0, 0, 0, 0, 0, 0, 0x37, 4, 0, 0x23, 9, 0]))).toEqual({ type: "image/webp", w: 1080, h: 2340 });
    expect((await checkPhoto(file(png(10, 10), "text/html"))).type).toBe("image/png");
  });

  it.each([
    ["a drawing with script in it", "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"],
    ["a web page", "<!doctype html><script>alert(1)</script>"],
    ["a program", "MZ\u0090\u0000"], ["an Android app", "PK\u0003\u0004"], ["a PDF", "%PDF-1.7"], ["nothing", ""], ["a cut-off photo", "\u00ff\u00d8\u00ff"]
  ])("turns away %s that calls itself a JPG", async (_what, text) => {
    await expect(checkPhoto(file(bytes(text)))).rejects.toThrow(/not a photo/);
  });

  it("turns away pictures that would unpack to a size that freezes the phone", async () => {
    await expect(checkPhoto(file(png(60000, 60000)))).rejects.toThrow(/too large to open safely/);
    await expect(checkPhoto(file(png(0, 10)))).rejects.toThrow(/not a photo/);
    await expect(checkPhoto({ size: 21 * 1024 * 1024 } as Blob)).rejects.toThrow(/too big/);
  });
});
