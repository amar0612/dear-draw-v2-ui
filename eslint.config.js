import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";

// Imports nobody in this repository may use (README §2: no Supabase SDK or
// direct backend access from the frontend).
const forbiddenEverywhere = [
  { group: ["@supabase/*", "supabase", "pg", "postgres"], message: "The frontend never talks to the database or Supabase directly (README §2)." }
];

// Layer rules, stage 1 (docs/TESTING.md §2). dependency-cruiser takes over
// the full rule set, including no cross-feature imports, in stage 2.
const notAdapters = { group: ["**/adapters", "**/adapters/**"], message: "Only src/services may import adapters (docs/ARCHITECTURE.md §3)." };
const notMocks = { group: ["**/mocks", "**/mocks/**"], message: "Only src/adapters may read mocks/ (docs/ARCHITECTURE.md §3)." };
const notScenarios = { group: ["**/test/scenarios", "**/test/scenarios/**"], message: "Test scenarios are never imported by production code (docs/TESTING.md §1.1)." };
const notServices = { group: ["**/services", "**/services/**"], message: "Pages compose routes only; data access belongs in features (docs/ARCHITECTURE.md §3)." };

const restrict = (...patterns) => ["error", { patterns: [...forbiddenEverywhere, ...patterns] }];

export default tseslint.config(
  { ignores: ["dist", "dist-review", "coverage", "playwright-report", "test-results", "contracts/generated", "node_modules"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname }
    },
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.strict.rules,
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "no-restricted-imports": restrict(notAdapters, notMocks, notScenarios)
    }
  },
  { files: ["src/services/**/*.{ts,tsx}"], rules: { "no-restricted-imports": restrict(notMocks, notScenarios) } },
  { files: ["src/adapters/**/*.{ts,tsx}"], rules: { "no-restricted-imports": restrict(notScenarios) } },
  { files: ["src/pages/**/*.{ts,tsx}"], rules: { "no-restricted-imports": restrict(notAdapters, notMocks, notScenarios, notServices) } },
  {
    files: ["test/**/*.{ts,tsx}", "src/**/*.test.{ts,tsx}", "src/test/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: forbiddenEverywhere }] }
  },
  {
    files: ["vite.config.ts", "playwright.config.ts", "e2e/**/*.ts", "scripts/**/*.ts"],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    files: ["**/*.{js,mjs}"],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, sourceType: "module", globals: { ...globals.node } }
  }
);
