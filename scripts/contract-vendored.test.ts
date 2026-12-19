import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

describe("vendored contract (contracts/README.md)", () => {
  it("openapi-v1.json matches the SHA-256 recorded in contracts/README.md", () => {
    const recorded = /\| SHA-256 \| `([0-9a-f]{64})` \|/.exec(readFileSync("contracts/README.md", "utf8"))?.[1];
    const actual = createHash("sha256").update(readFileSync("contracts/openapi-v1.json")).digest("hex");
    expect(recorded).toBeDefined();
    expect(actual).toBe(recorded);
  });

  it("only the public contract is vendored; the authenticated app API is not", () => {
    const files = readdirSync("contracts");
    expect(files.filter((f) => f.endsWith(".json"))).toEqual(["openapi-v1.json"]);
  });

  it("adds no Supabase, database or auth client dependency", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(names.filter((n) => /supabase|^pg$|postgres|auth/i.test(n))).toEqual([]);
  });
});
