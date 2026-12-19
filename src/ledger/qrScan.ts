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

async function withJsQr(src: CanvasImageSource, w: number, h: number): Promise<string | null> {
  const { default: jsQR } = await import("jsqr");
  const scale = Math.min(1, 1024 / Math.max(w, h));
  canvas ??= document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(img.data, img.width, img.height)?.data ?? null;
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
  return withJsQr(src, w, h);
}

export async function readQrFromFile(file: File): Promise<string | null> {
  const bmp = await createImageBitmap(file);
  try {
    return await readQr(bmp);
  } finally {
    bmp.close();
  }
}
