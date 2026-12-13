/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// PREVIEW=1: a single-folder build for hosts with no service workers and no
// path routing (relative asset paths, no PWA). Pair with VITE_ROUTER=memory.
const preview = process.env.PREVIEW === "1";

export default defineConfig({
  base: preview ? "./" : "/",
  plugins: [
    react(),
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
        background_color: "#070b14",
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
        // Only the Latin font subsets are used by the UI copy.
        globIgnores: ["**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2"],
        navigateFallback: "/index.html",
        // Result alerts: push and notificationclick handlers (public/push-sw.js).
        importScripts: ["push-sw.js"],
        navigateFallbackDenylist: [/^\/v1\//],
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith("/v1/"), handler: "NetworkOnly" }]
      },
      devOptions: { enabled: false }
    })
  ],
  build: { target: "es2022", sourcemap: true },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true
  }
});
