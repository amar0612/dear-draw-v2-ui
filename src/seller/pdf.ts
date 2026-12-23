import type { Table } from "./tables";

/**
 * A PDF made on the phone, with nothing sent anywhere. Pages are drawn as
 * pictures, so rupee signs and names in Hindi or Bengali come out as typed.
 */
const W = 1240;
const H = 1754;
const EDGE = 84;

/** Puts page pictures (JPEG) in a PDF file, one A4 page each. */
export function pdfOf(pages: { jpeg: Uint8Array; width: number; height: number }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const at: number[] = [];
  let size = 0;
  const put = (x: string | Uint8Array) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); size += b.length; };
  const obj = (id: number, body: () => void) => { at[id] = size; put(`${id} 0 obj\n`); body(); put("\nendobj\n"); };
  put("%PDF-1.4\n");
  obj(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] >>`));
  pages.forEach((p, i) => {
    const id = 3 + i * 3;
    const draw = "q 595 0 0 842 0 0 cm /P Do Q";
    obj(id, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`));
    obj(id + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); put(p.jpeg); put("\nendstream"); });
    obj(id + 2, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
  });
  const start = size;
  const n = 3 + pages.length * 3;
  put(`xref\n0 ${n}\n0000000000 65535 f \n`);
  for (let i = 1; i < n; i++) put(`${String(at[i] ?? 0).padStart(10, "0")} 00000 n \n`);
  put(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const jpegOf = (c: HTMLCanvasElement) => new Promise<Uint8Array>((ok, no) => c.toBlob((b) => (b ? b.arrayBuffer().then((x) => ok(new Uint8Array(x)), no) : no(new Error("No picture"))), "image/jpeg", 0.86));

/** Breaks text to fit a column, inside a word if it has to. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= width) { line = next; continue; }
    if (line) out.push(line);
    line = "";
    for (const ch of word) { if (line && g.measureText(line + ch).width > width) { out.push(line); line = ""; } line += ch; }
  }
  return [...out, line];
}

export async function tablesPdf(title: string, sub: string, tables: Table[]): Promise<Blob> {
  const pages: Uint8Array[] = [];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("This browser cannot draw the pages.");
  const font = (px: number, weight = 400) => { g.font = `${weight} ${px}px "Noto Sans", "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif`; };
  const rule = (yy: number, color: string, h = 1) => { g.fillStyle = color; g.fillRect(EDGE, yy, W - EDGE * 2, h); };
  let y = 0;
  const open = () => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.fillStyle = "#12141b"; font(pages.length ? 24 : 40, 600);
    y = pages.length ? 96 : 118;
    g.fillText(title, EDGE, y);
    font(21); g.fillStyle = "#5b5f6b";
    if (!pages.length) { y += 36; g.fillText(sub, EDGE, y); }
    y += 22; rule(y, "#a98a45", 2); y += 26;
  };
  const close = async () => {
    font(19); g.fillStyle = "#5b5f6b"; g.textAlign = "left"; g.fillText("Dear Draw shop ledger. A private record, not an official document.", EDGE, H - 56);
    g.textAlign = "right"; g.fillText(`Page ${pages.length + 1}`, W - EDGE, H - 56);
    pages.push(await jpegOf(c));
  };
  open();
  for (const t of tables) {
    // A column of figures is as wide as its longest figure, so no amount is ever broken over two lines. Text shares the rest.
    font(18, 600);
    const figures = t.widths.map((_, i) => (t.right.includes(i) ? 28 + Math.max(...[...(t.head[i] ?? "").split(" "), ...[...t.rows, ...(t.total ? [t.total] : [])].map((r) => r[i] ?? "")].map((x) => g.measureText(x).width)) : 0));
    const spare = W - EDGE * 2 - figures.reduce((s, w) => s + w, 0);
    const share = t.widths.reduce((s, w, i) => s + (t.right.includes(i) ? 0 : w), 0);
    const cols = t.widths.map((w, i) => figures[i] || (w / share) * spare);
    const row = (cells: string[], weight: number, color: string) => {
      font(18, weight);
      const lines = cells.map((x, i) => wrap(g, x, (cols[i] ?? 0) - 26));
      const h = Math.max(1, ...lines.map((l) => l.length)) * 24 + 14;
      return { h, draw: () => {
        font(18, weight); g.fillStyle = color;
        let x = EDGE;
        lines.forEach((ls, i) => {
          const w = cols[i] ?? 0;
          const right = t.right.includes(i);
          g.textAlign = right ? "right" : "left";
          ls.forEach((l, k) => g.fillText(l, right ? x + w - 6 : x + (i ? 10 : 0), y + 26 + k * 24));
          x += w;
        });
        y += h;
      } };
    };
    const head = () => { row(t.head, 600, "#6f5a28").draw(); rule(y, "#a98a45"); y += 2; };
    if (y + 190 > H - 110) { await close(); open(); }
    y += 22; font(27, 600); g.fillStyle = "#12141b"; g.textAlign = "left"; g.fillText(t.title, EDGE, y + 18); y += 38;
    if (!t.rows.length) { font(20); g.fillStyle = "#5b5f6b"; g.fillText("Nothing for these dates.", EDGE, y + 24); y += 50; continue; }
    head();
    for (const cells of [...t.rows, ...(t.total ? [t.total] : [])]) {
      const last = cells === t.total;
      const r = row(cells, last ? 600 : 400, "#12141b");
      if (y + r.h > H - 110) { await close(); open(); head(); }
      if (last) rule(y, "#a98a45", 2);
      r.draw();
      if (!last) rule(y, "#e3e1da");
    }
    y += 24;
  }
  await close();
  return new Blob([pdfOf(pages.map((jpeg) => ({ jpeg, width: W, height: H }))) as BlobPart], { type: "application/pdf" });
}
