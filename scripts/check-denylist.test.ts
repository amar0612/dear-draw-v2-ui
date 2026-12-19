import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The planted values are assembled at runtime so this file never contains
// a string the scanners would flag.
const planted: Record<string, string> = {
  "Supabase secret API key": `const k = "${"sb_" + "secret_"}${"x".repeat(24)}";`,
  "Supabase service role reference": `const role = "${"service" + "_role"}";`,
  "Supabase client SDK": `import { createClient } from "${"@supabase/" + "supabase-js"}";`,
  "JWT-shaped token": `const t = "${["eyJ" + "a".repeat(12), "eyJ" + "b".repeat(12), "c".repeat(12)].join(".")}";`,
  "PostgreSQL connection string with password": `const u = "${"postgres://user:" + "pw" + "@host/db"}";`
};

function scan(dir: string): { ok: boolean; output: string } {
  try {
    const out = execFileSync("node", ["scripts/check-denylist.mjs", dir], { encoding: "utf8", stdio: "pipe" });
    return { ok: true, output: out };
  } catch (e) {
    const err = e as { stderr?: string; stdout?: string };
    return { ok: false, output: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

describe("deny-list secret check", () => {
  it.each(Object.entries(planted))("detects a planted %s", (name, line) => {
    const dir = mkdtempSync(join(tmpdir(), "denylist-"));
    try {
      writeFileSync(join(dir, "planted.ts"), `${line}\n`);
      const result = scan(dir);
      expect(result.ok).toBe(false);
      expect(result.output).toContain(name);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("passes clean files", () => {
    const dir = mkdtempSync(join(tmpdir(), "denylist-"));
    try {
      writeFileSync(join(dir, "clean.ts"), "export const greeting = \"hello\";\n");
      expect(scan(dir).ok).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
