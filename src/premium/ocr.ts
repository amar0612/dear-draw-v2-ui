/**
 * Reads a receipt photo on the device. The engine and its English model are
 * served from this site and loaded only when a seller scans; the photo never
 * leaves the phone.
 */

export interface OcrProgress {
  stage: "loading" | "reading";
  share: number;
}

function asset(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
}

/** Scale the photo up and convert it to high-contrast greyscale for the thermal print. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(2, Math.max(1, 1200 / bitmap.width));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available");
  ctx.filter = "grayscale(1)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export async function readReceiptImage(file: Blob, onProgress: (p: OcrProgress) => void): Promise<string> {
  onProgress({ stage: "loading", share: 0 });
  const [{ createWorker }, canvas] = await Promise.all([import("tesseract.js"), prepare(file)]);
  const worker = await createWorker("eng", 1, {
    langPath: asset("ocr"),
    workerPath: asset("ocr/worker.min.js"),
    corePath: asset("ocr/tesseract-core-simd-lstm.wasm.js"),
    workerBlobURL: false,
    cacheMethod: "none",
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress({ stage: "reading", share: m.progress });
    },
    errorHandler: () => undefined
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
