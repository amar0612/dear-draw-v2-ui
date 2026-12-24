// Packs a built site into one Cloudflare Worker, so a preview can be uploaded without Cloudflare's separate asset upload.
// Usage: node scripts/preview-worker.mjs <built site> <output folder>, then `wrangler deploy` in the output folder.
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error("Usage: node scripts/preview-worker.mjs <built site> <output folder>");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

rmSync(to, { recursive: true, force: true });
mkdirSync(join(to, "files"), { recursive: true });
const files = walk(from).map((p) => relative(from, p)).filter((p) => p !== "_headers" && !/^(ocr|map)\//.test(p));
files.forEach((p, i) => cpSync(join(from, p), join(to, "files", `${i}.bin`)));
writeFileSync(join(to, "worker.js"), `${files.map((_, i) => `import f${i} from "./files/${i}.bin";`).join("\n")}
const FILES = { ${files.map((p, i) => `${JSON.stringify(`/${p}`)}: [f${i}, ${JSON.stringify(TYPES[extname(p)] ?? "application/octet-stream")}]`).join(", ")} };
export default {
  fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    const { pathname } = new URL(request.url);
    // The receipt reader and any map files are too big for one Worker, so they come from the live site, which has the same files.
    if (/^\\/(ocr|map)\\/[\\w./-]+$/.test(pathname)) return fetch(\`https://dear-draw.evalixon.com\${pathname}\`);
    const asset = pathname.startsWith("/assets/");
    const file = Object.hasOwn(FILES, pathname) ? FILES[pathname] : asset ? null : FILES["/index.html"];
    const headers = { "x-robots-tag": "noindex", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "content-security-policy": "frame-ancestors 'none'; base-uri 'none'; object-src 'none'" };
    if (!file) return new Response("Not found", { status: 404, headers });
    return new Response(request.method === "HEAD" ? null : file[0], { headers: { ...headers, "content-type": file[1], "cache-control": asset ? "public, max-age=31536000, immutable" : "no-cache" } });
  }
};
`);
writeFileSync(join(to, "wrangler.toml"), `name = "dd2-web-preview"
main = "worker.js"
compatibility_date = "2026-12-01"
workers_dev = true
preview_urls = false
`);
