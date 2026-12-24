import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { ownStrings, resultsOnly } from "./vite.release.ts";

/** The results-only website (docs/WEBSITE.md): the Android app's screens at a normal web address, with room for ads. */
const files = process.env.VITE_RESULTS_URL?.trim() ?? "";
const client = process.env.VITE_ADSENSE_CLIENT?.trim() ?? "";
const unit = process.env.VITE_ADSENSE_SLOT?.trim() ?? "";
if (!/^https:\/\/[^\s/]+/.test(files)) throw new Error("Set VITE_RESULTS_URL to the https address of the results files (docs/WEBSITE.md).");
if ((client || unit) && !(/^ca-pub-\d{16}$/.test(client) && /^\d+$/.test(unit))) throw new Error("Set both VITE_ADSENSE_CLIENT (ca-pub- and 16 digits) and VITE_ADSENSE_SLOT (digits), or neither.");
const version = /^versionName=(.+)$/m.exec(readFileSync(new URL("./android/version.properties", import.meta.url), "utf8"))?.[1]?.trim() ?? "";

export default defineConfig({
  root: "src/web",
  base: "/",
  publicDir: "public",
  define: {
    "import.meta.env.VITE_RESULTS_ONLY": JSON.stringify("1"),
    "import.meta.env.VITE_RESULTS_URL": JSON.stringify(files),
    "import.meta.env.VITE_ADSENSE_CLIENT": JSON.stringify(client),
    "import.meta.env.VITE_ADSENSE_SLOT": JSON.stringify(unit),
    "import.meta.env.VITE_ADS_PREVIEW": JSON.stringify(process.env.VITE_ADS_PREVIEW === "1" ? "1" : ""),
    __APP_VERSION__: JSON.stringify(version)
  },
  plugins: [react(), resultsOnly(), ownStrings()],
  build: { target: "es2022", outDir: "../../dist-web", emptyOutDir: true, sourcemap: false }
});
