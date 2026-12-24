import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "dist-android", "dist-web", "src/web/public", "android", "dev-dist", "coverage", "src/api/generated", "workers/push/node_modules", "workers/push/.wrangler", "public/push-sw.js"] },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: { ecmaVersion: 2023, globals: { ...globals.browser } },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/consistent-type-imports": "error",
      // UI components must not reach the transport directly: data goes through
      // the API context (src/api/context.tsx) and the query hooks.
      "no-restricted-imports": ["error", { patterns: [
        { group: ["**/api/http", "**/api/mock/*"], message: "Use the DearDrawApi from the API context, not a concrete client." }
      ] }]
    }
  },
  {
    files: ["src/api/**", "src/android/runtime.ts", "src/web/runtime.ts", "src/**/*.test.{ts,tsx}", "src/test/**"],
    rules: { "no-restricted-imports": "off" }
  },
  {
    files: ["src/**/*.test.{ts,tsx}", "src/test/**", "workers/push/test/**"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" }
  },
  { files: ["vite.config.ts", "vite.android.config.ts", "vite.web.config.ts", "scripts/**", "workers/push/scripts/**", "workers/push/test/**"], languageOptions: { globals: { ...globals.node } } }
);
