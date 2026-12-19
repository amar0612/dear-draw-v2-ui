// Deny-list secret check (docs/TESTING.md §2, stage 1). Complements gitleaks:
// fails if source, tests, configuration or the built dist/ contain anything
// that looks like a backend credential or a direct Supabase dependency.
// Usage: node scripts/check-denylist.mjs [paths...]
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ["src", "test", "e2e", "contracts", "mocks", "public", "index.html", "package.json", "dist"];
const skipDirs = new Set(["node_modules", ".git", "coverage", "playwright-report", "test-results"]);
const textExt = /\.(m?[jt]sx?|json|html|css|md|txt|svg|map|webmanifest|ya?ml|env|example)$/i;

// Built from parts so that this file does not match its own rules.
const RULES = [
  ["Supabase secret API key", new RegExp("sb_" + "secret_[A-Za-z0-9_-]{10,}")],
  ["Supabase service role reference", new RegExp("service" + "_role", "i")],
  ["Supabase client SDK", new RegExp("@supabase/" + "(supabase-js|ssr|auth-js|postgrest-js)")],
  ["JWT-shaped token", new RegExp("eyJ[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}")],
  ["PostgreSQL connection string with password", new RegExp("postgres(ql)?://[^\\s:/@]+:[^\\s@]+@")],
  ["Private key block", new RegExp("-----BEGIN [A-Z ]*PRIVATE " + "KEY-----")]
];

function* walk(path) {
  if (!existsSync(path)) return;
  const st = statSync(path);
  if (st.isDirectory()) {
    for (const name of readdirSync(path)) if (!skipDirs.has(name)) yield* walk(join(path, name));
  } else if (st.isFile() && (textExt.test(path) || path.endsWith("index.html"))) {
    yield path;
  }
}

const findings = [];
let scanned = 0;
for (const root of roots) {
  for (const file of walk(root)) {
    scanned++;
    const text = readFileSync(file, "utf8");
    for (const [name, re] of RULES) {
      const m = re.exec(text);
      if (m) {
        const line = text.slice(0, m.index).split("\n").length;
        findings.push(`${relative(".", file)}:${line}: ${name}`);
      }
    }
  }
}

if (findings.length) {
  console.error(`Deny-list check failed (${findings.length} finding(s)):\n` + findings.join("\n"));
  process.exit(1);
}
console.log(`Deny-list check passed: ${scanned} files scanned.`);
