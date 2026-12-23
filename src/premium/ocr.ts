/**
 * Reads a receipt photo on the device. The engine and its English model are
 * served from this site and loaded only when a seller scans; the photo never
 * leaves the phone.
 */

export interface OcrProgress {
  stage: "loading" | "reading";
  share: number;
}

const MAX_WIDTH = 3000;
const LOAD_LIMIT_MS = 90_000;
const NOT_READY = "The receipt reader could not start. Check your internet and try again, or tap Type it in.";

/** Gives up on a reader that neither starts nor fails, such as on a dropped connection. */
function started<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(NOT_READY)), LOAD_LIMIT_MS);
    work.then(resolve, () => reject(new Error(NOT_READY))).finally(() => clearTimeout(timer));
  });
}

function asset(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
}

/** Scale the photo up and convert it to high-contrast greyscale for the thermal print. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  // Small photos are enlarged; very large ones are reduced, or phones run out of memory.
  const scale = bitmap.width > MAX_WIDTH ? MAX_WIDTH / bitmap.width : Math.min(2, Math.max(1, 1200 / bitmap.width));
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

async function loadModel(): Promise<Uint8Array> {
  const r = await fetch(asset("ocr/eng.traineddata.b64.txt"));
  if (!r.ok) throw new Error(NOT_READY);
  const text = (await r.text()).trim();
  const bin = atob(text);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Hands the English model to tesseract.js 7.0.0 without it fetching a file.
 * The library sends the language list to its worker twice: first to load the
 * data (reading \`data\` as the model bytes), then to start the engine (where
 * it reads \`data\` as the language name). Each send copies the object, so a
 * getter can give the bytes the first time and "eng" after that. The library
 * version is pinned; recheck this if it is upgraded.
 */
function modelLang(bytes: Uint8Array): { code: string; data: Uint8Array | string } {
  let reads = 0;
  return {
    code: "eng",
    get data() {
      reads += 1;
      return reads === 1 ? bytes : "eng";
    }
  };
}

export async function readReceiptImage(file: Blob, onProgress: (p: OcrProgress) => void): Promise<string> {
  onProgress({ stage: "loading", share: 0 });
  const canvas = await prepare(file).catch(() => { throw new Error("This photo could not be opened. Take a new one, or choose a JPG or PNG."); });
  const [{ createWorker }, model] = await started(Promise.all([import("tesseract.js"), loadModel()]));
  const worker = await started(createWorker([modelLang(model)] as unknown as string, 1, {
    workerPath: asset("ocr/worker.min.js"),
    corePath: asset("ocr/tesseract-core-simd-lstm.wasm.js"),
    workerBlobURL: false,
    cacheMethod: "none",
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress({ stage: "reading", share: m.progress });
    },
    errorHandler: () => undefined
  }));
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(canvas);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
