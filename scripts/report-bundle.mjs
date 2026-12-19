// Reports gzipped JS and CSS sizes of the production build (docs/TESTING.md
// §2: reported only in stage 1; enforced against docs/DESIGN_SYSTEM.md §9 later).
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dir = "dist/assets";
if (!existsSync(dir)) {
  console.error("No dist/assets: run `npm run build` first.");
  process.exit(1);
}
const TARGET_INITIAL_JS_GZIP_KB = 170;
const rows = readdirSync(dir)
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => {
    const buf = readFileSync(join(dir, f));
    return { file: f, kb: buf.length / 1024, gz: gzipSync(buf, { level: 9 }).length / 1024 };
  })
  .sort((a, b) => b.gz - a.gz);

for (const r of rows) console.log(`${r.gz.toFixed(1).padStart(8)} KB gz  ${r.kb.toFixed(1).padStart(8)} KB  ${r.file}`);
const html = readFileSync("dist/index.html", "utf8");
const initial = rows.filter((r) => r.file.endsWith(".js") && html.includes(r.file));
const initialGz = initial.reduce((s, r) => s + r.gz, 0);
console.log(`Initial JS (referenced by index.html): ${initialGz.toFixed(1)} KB gz; target ${TARGET_INITIAL_JS_GZIP_KB} KB (reported, not enforced).`);
