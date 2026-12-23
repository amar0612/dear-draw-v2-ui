/**
 * Looks at the first bytes of a chosen file before the browser opens it as a
 * picture. The file name and type are not trusted: both can be made up.
 *
 * Only JPEG, PNG and WebP pass. An SVG (which can carry script), a PDF, a
 * program or a web page renamed to .jpg is turned away, and so is a small file
 * that claims to unpack into a picture big enough to freeze the phone.
 */

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_DOTS = 60_000_000;
const HEAD = 512 * 1024;

export interface PhotoKind { type: "image/jpeg" | "image/png" | "image/webp"; w: number; h: number }

export function photoKind(b: Uint8Array): PhotoKind | null {
  const u8 = (i: number) => b[i] ?? 0;
  const be16 = (i: number) => u8(i) * 256 + u8(i + 1);
  const le24 = (i: number) => u8(i) + u8(i + 1) * 256 + u8(i + 2) * 65536;
  const word = (i: number) => String.fromCharCode(u8(i), u8(i + 1), u8(i + 2), u8(i + 3));
  if (u8(0) === 0x89 && word(1) === "PNG\r" && word(12) === "IHDR") return { type: "image/png", w: be16(16) * 65536 + be16(18), h: be16(20) * 65536 + be16(22) };
  if (word(0) === "RIFF" && word(8) === "WEBP") {
    if (word(12) === "VP8X") return { type: "image/webp", w: le24(24) + 1, h: le24(27) + 1 };
    if (word(12) === "VP8L") return { type: "image/webp", w: ((u8(22) & 0x3f) << 8 | u8(21)) + 1, h: ((u8(24) & 0x0f) << 10 | u8(23) << 2 | u8(22) >> 6) + 1 };
    if (word(12) === "VP8 ") return { type: "image/webp", w: (u8(27) & 0x3f) << 8 | u8(26), h: (u8(29) & 0x3f) << 8 | u8(28) };
    return null;
  }
  if (be16(0) !== 0xffd8) return null;
  // JPEG: walk the parts until the one that holds the size.
  for (let i = 2; i + 9 < b.length;) {
    if (u8(i) !== 0xff) return null;
    const mark = u8(i + 1);
    if (mark === 0xff) { i++; continue; }
    if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) return { type: "image/jpeg", h: be16(i + 5), w: be16(i + 7) };
    if (mark === 0xda || mark === 0xd9) return null;
    const len = be16(i + 2);
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

/** The same bytes, labelled as what they really are; or an error the seller can act on. */
export async function checkPhoto(file: Blob): Promise<Blob> {
  if (file.size > MAX_BYTES) throw new Error("This file is too big. Take a normal photo of the receipt.");
  const kind = photoKind(new Uint8Array(await file.slice(0, HEAD).arrayBuffer()));
  if (!kind || !kind.w || !kind.h) throw new Error("This file is not a photo this app opens. Take a new one, or choose a JPG or PNG.");
  if (kind.w * kind.h > MAX_DOTS) throw new Error("This picture is too large to open safely. Take a normal photo of the receipt.");
  return file.slice(0, file.size, kind.type);
}
