/// <reference types="vitest/config" />
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// PREVIEW=1: a single-folder build for hosts with no service workers and no
// path routing (relative asset paths, no PWA). Pair with VITE_ROUTER=memory.
const preview = process.env.PREVIEW === "1";

// On-device receipt reading (premium demo). The OCR engine and its English
// model are served from our own origin, never a CDN, and only fetched when a
// seller actually scans a receipt. They are kept out of the PWA precache.
const OCR_FILES: Record<string, string> = {
  "ocr/worker.min.js": "node_modules/tesseract.js/dist/worker.min.js",
  "ocr/tesseract-core-simd-lstm.wasm.js": "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "ocr/eng.traineddata.b64.txt": "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"
};
// The model is shipped as base64 text so that hosts serving only common file
// types (such as the claude.ai preview) can serve it.
const readOcr = (key: string, file: string) => (key.endsWith(".b64.txt") ? Buffer.from(readFileSync(file).toString("base64")) : readFileSync(file));

function ocrAssets(): Plugin {
  return {
    name: "dear-draw-ocr-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const key = (req.url ?? "").split("?")[0]?.replace(/^\//, "") ?? "";
        const file = OCR_FILES[key];
        if (!file) return next();
        res.setHeader("Content-Type", key.endsWith(".js") ? "text/javascript" : "text/plain");
        res.end(readOcr(key, file));
      });
    },
    generateBundle() {
      for (const [fileName, file] of Object.entries(OCR_FILES)) {
        this.emitFile({ type: "asset", fileName, source: readOcr(fileName, file) });
      }
    }
  };
}

export default defineConfig({
  base: preview ? "./" : "/",
  plugins: [
    react(),
    ocrAssets(),
    VitePWA({
      // The preview keeps the virtual modules but generates no service worker.
      disable: preview,
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons/apple-touch-icon.png"],
      manifest: {
        name: "Dear Draw",
        short_name: "Dear Draw",
        description: "Published Nagaland Dear results with verification and source provenance.",
        lang: "en-IN",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#000000",
        theme_color: "#070b14",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      },
      workbox: {
        // Precache the app shell only. Results are never cached by the service
        // worker: a draw that moves to under_review or withheld must not show
        // numbers from an earlier response (backend FRONTEND_INTEGRATION.md rule 3).
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // Precache only the Latin and Latin Extended font files (Latin Extended
        // carries the rupee sign). Hindi, Bengali and other scripts download on
        // demand, the first time text in them is shown.
        globIgnores: ["**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2", "**/ibm-plex-mono-latin-ext-*.woff2", "**/*-italic.woff2", "**/*-symbols2-*.woff2", "**/noto-sans-devanagari-*.woff2", "**/noto-sans-bengali-*.woff2", "ocr/**", "map/**", "assets/maplibre-gl*"],
        navigateFallback: "/index.html",
        // Result alerts: push and notificationclick handlers (public/push-sw.js).
        importScripts: ["push-sw.js"],
        navigateFallbackDenylist: [/^\/v1\//],
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith("/v1/"), handler: "NetworkOnly" }]
      },
      devOptions: { enabled: false }
    })
  ],
  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      output: {
        // The map's worker is an .mjs file; serve it as .js so every static host accepts it.
        assetFileNames: (info) => (info.names.some((n) => n.endsWith(".mjs")) ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]")
      }
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // Styles are skipped in tests, except when one is read as text (styleClash.test.ts).
    css: { include: [/\.css\?raw/] },
    restoreMocks: true
  }
});
