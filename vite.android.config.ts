import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { isAndroidString } from "./src/android/strings";

const files = process.env.VITE_RESULTS_URL?.trim() ?? "";
const address = files || (process.env.VITE_API_BASE_URL?.trim() ?? "");
const store = process.env.ANDROID_STORE_BUILD === "1";
if (!/^https:\/\/[^\s/]+/.test(address)) throw new Error("Set VITE_RESULTS_URL to the https address of the results files, or VITE_API_BASE_URL to the results API (docs/ANDROID.md).");
if (store && /staging|\.r2\.dev|\.workers\.dev/.test(address)) throw new Error("A store build must not use staging or a Cloudflare test address. Set VITE_RESULTS_URL to the production address.");
if (store && !files) throw new Error("A store build reads the published results files. Set VITE_RESULTS_URL.");

const version = /^versionName=(.+)$/m.exec(readFileSync(new URL("./android/version.properties", import.meta.url), "utf8"))?.[1]?.trim();
if (!version) throw new Error("versionName is missing from android/version.properties");

/** Release 1 is results only: the build fails if code for anything else reaches the bundle. */
const NOT_IN_RELEASE_1 = /\/src\/(premium\/(?!haptics\.ts)|visitors\/|seller\/|account\/|push\/|saved\/|api\/mock\/|api\/config|components\/insights\/|components\/home\/Scratch|pages\/(Insights|Number|Saved|Ledger)Page)/;
function resultsOnly(): Plugin {
  return {
    name: "dear-draw-results-only",
    generateBundle(_, bundle) {
      const found = Object.values(bundle).flatMap((c) => (c.type === "chunk" ? Object.entries(c.modules).filter(([id, m]) => m.renderedLength > 0 && NOT_IN_RELEASE_1.test(id)).map(([id]) => id) : []));
      if (found.length) this.error(`Not part of the results-only app:\n${found.join("\n")}`);
    }
  };
}

/** Keeps only this app's translated strings. Each one is a single `"key": "text",` line. */
function ownStrings(): Plugin {
  return {
    name: "dear-draw-own-strings",
    enforce: "pre",
    transform(code, id) {
      if (!/\/src\/i18n\/(en|hi|bn)\.ts$/.test(id)) return null;
      const kept = code.split("\n").filter((line) => { const key = /^\s*"([\w.]+)":/.exec(line)?.[1]; return !key || isAndroidString(key); }).join("\n");
      return { code: kept, map: null };
    }
  };
}

export default defineConfig({
  root: "src/android",
  base: "./",
  publicDir: false,
  define: {
    "import.meta.env.VITE_RESULTS_ONLY": JSON.stringify("1"),
    "import.meta.env.VITE_API_BASE_URL": JSON.stringify(files ? "" : address),
    "import.meta.env.VITE_RESULTS_URL": JSON.stringify(files),
    // The app has no ads yet.
    "import.meta.env.VITE_ADSENSE_CLIENT": JSON.stringify(""),
    "import.meta.env.VITE_ADSENSE_SLOT": JSON.stringify(""),
    "import.meta.env.VITE_ADS_PREVIEW": JSON.stringify(""),
    "import.meta.env.VITE_TEST_BUILD": JSON.stringify(store ? "" : "1"),
    __APP_VERSION__: JSON.stringify(version)
  },
  plugins: [
    react(),
    resultsOnly(),
    ownStrings(),
    { name: "dear-draw-csp", transformIndexHtml: (html) => html.replace("%API_ORIGIN%", new URL(address).origin) }
  ],
  build: { target: "es2022", outDir: "../../dist-android", emptyOutDir: true, sourcemap: false }
});
