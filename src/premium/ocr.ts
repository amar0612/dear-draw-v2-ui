/**
 * Reads a receipt photo on the device. The engine and its English model are
 * served from this site and loaded only when a seller scans; the photo never
 * leaves the phone.
 */

import { parseReceipt } from "./receipt";
import { cleanReceipt, resize, toGray, turn, type Gray } from "./receiptImage";

const rowsIn = (text: string) => parseReceipt(text).rows.length;

export interface OcrProgress {
  stage: "loading" | "reading";
  share: number;
}

const MAX_SIDE = 3200;
const LOAD_LIMIT_MS = 90_000;
const READ_LIMIT_MS = 120_000;
const NOT_READY = "The receipt reader could not start. Check your internet and try again, or tap Type it in.";

/** Gives up on a reader that neither starts nor fails, such as on a dropped connection. */
function started<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(NOT_READY)), LOAD_LIMIT_MS);
    work.then(resolve, () => reject(new Error(NOT_READY))).finally(() => clearTimeout(timer));
  });
}

/** A picture made to keep the reader busy for ever is dropped. */
function inTime<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("This photo took too long to read. Try a sharper photo of the receipt alone.")), READ_LIMIT_MS);
    work.then(resolve, () => reject(new Error("This photo could not be read. Try another one."))).finally(() => clearTimeout(timer));
  });
}

function asset(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
}

/** The photo as plain dots. Only these go to the reader, never the file itself. */
async function open(file: Blob): Promise<Gray> {
  const bitmap = await createImageBitmap(file);
  // Very large photos are reduced, or phones run out of memory.
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return toGray(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
}

function toCanvas(g: Gray): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = g.w;
  canvas.height = g.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  const image = ctx.createImageData(g.w, g.h);
  for (let i = 0, k = 0; i < g.px.length; i++, k += 4) {
    const v = g.px[i] as number;
    image.data[k] = v;
    image.data[k + 1] = v;
    image.data[k + 2] = v;
    image.data[k + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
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

/** The receipt's text, read twice when it holds ticket rows. Pass only a file that went through checkPhoto. */
export async function readReceiptImage(file: Blob, onProgress: (p: OcrProgress) => void): Promise<string[]> {
  onProgress({ stage: "loading", share: 0 });
  let pass = 0;
  const photo = await open(file).catch(() => { throw new Error("This photo could not be opened. Take a new one, or choose a JPG or PNG."); });
  const [{ createWorker }, model] = await started(Promise.all([import("tesseract.js"), loadModel()]));
  const worker = await started(createWorker([modelLang(model)] as unknown as string, 1, {
    workerPath: asset("ocr/worker.min.js"),
    corePath: asset("ocr/tesseract-core-simd-lstm.wasm.js"),
    workerBlobURL: false,
    cacheMethod: "none",
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress({ stage: "reading", share: (pass + m.progress) / 2 });
    },
    errorHandler: () => undefined
  }));
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never, preserve_interword_spaces: "1" });
    let clean = cleanReceipt(photo);
    const read = async (g: Gray) => (await inTime(worker.recognize(toCanvas(g)))).data.text;
    let first = await read(clean);
    // Nothing that looks like a ticket row: the photo may be upside down.
    if (!rowsIn(first)) {
      const turned = turn(clean, 2);
      const text = await read(turned);
      if (rowsIn(text)) { clean = turned; first = text; }
    }
    if (!rowsIn(first)) return [first];
    pass = 1;
    // A second look at another size: a digit misread once is seldom misread the same way twice.
    return [first, await read(resize(clean, Math.round(clean.w * 0.8), Math.round(clean.h * 0.8)))];
  } finally {
    await worker.terminate();
  }
}
