/**
 * Reads a QR code from the camera or a photo. Uses the browser's own
 * BarcodeDetector where it exists (Chrome on Android) and falls back to
 * jsQR, which is loaded only when it is first needed.
 */
type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

function nativeDetector(): Detector | null {
  const BD = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  try {
    return BD ? new BD({ formats: ["qr_code"] }) : null;
  } catch {
    return null;
  }
}

let canvas: HTMLCanvasElement | null = null;

type Box = [number, number, number, number];

/** The whole picture first, then the middle, then overlapping parts: jsQR finds small codes far better once they fill more of the frame. */
function regions(w: number, h: number, thorough: boolean): Box[] {
  const out: Box[] = [[0, 0, w, h], [w * 0.2, h * 0.2, w * 0.6, h * 0.6]];
  if (!thorough) return out;
  for (const f of [0.5, 0.35]) {
    const cw = w * f, ch = h * f;
    for (let y = 0; y + ch <= h + 1; y += ch / 2) for (let x = 0; x + cw <= w + 1; x += cw / 2) out.push([x, y, cw, ch]);
  }
  return out;
}

async function withJsQr(src: CanvasImageSource, w: number, h: number, thorough: boolean): Promise<string | null> {
  const { default: jsQR } = await import("jsqr");
  canvas ??= document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  for (const [x, y, cw, ch] of regions(w, h, thorough)) {
    const scale = Math.min(2, 800 / Math.max(cw, ch));
    canvas.width = Math.max(1, Math.round(cw * scale));
    canvas.height = Math.max(1, Math.round(ch * scale));
    ctx.drawImage(src, x, y, cw, ch, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const found = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" })?.data;
    if (found) return found;
  }
  return null;
}

export async function readQr(src: HTMLVideoElement | ImageBitmap): Promise<string | null> {
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width;
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  const d = nativeDetector();
  if (d) {
    try {
      const found = await d.detect(src);
      if (found[0]?.rawValue) return found[0].rawValue;
    } catch {
      /* fall through to jsQR */
    }
  }
  // A camera frame is retried many times a second, so keep it quick; a photo gets the full search.
  return withJsQr(src, w, h, !(src instanceof HTMLVideoElement));
}

export async function readQrFromFile(file: File): Promise<string | null> {
  const bmp = await createImageBitmap(file);
  try {
    return await readQr(bmp);
  } finally {
    bmp.close();
  }
}
