// Fails if contracts/generated/schema.ts is not what openapi-typescript
// generates from contracts/openapi-v1.json today (docs/API_INTEGRATION.md §3).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const committed = "contracts/generated/schema.ts";
const dir = mkdtempSync(join(tmpdir(), "api-types-"));
const fresh = join(dir, "schema.ts");
try {
  execFileSync(process.execPath, ["node_modules/openapi-typescript/bin/cli.js", "contracts/openapi-v1.json", "-o", fresh], { stdio: "pipe" });
  if (readFileSync(fresh, "utf8") !== readFileSync(committed, "utf8")) {
    console.error(`${committed} is out of date. Run: npm run api:types`);
    process.exit(1);
  }
  console.log(`${committed} matches contracts/openapi-v1.json.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
