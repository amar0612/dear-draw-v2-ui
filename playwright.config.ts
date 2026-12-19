import { defineConfig, devices } from "@playwright/test";

// Stage 1 (docs/TESTING.md §2): Chromium at the 360 x 640 baseline phone
// viewport only. Tablet, desktop and throttled profiles are added later.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "off"
  },
  // 4173: the production build. 4174: the review build (npm run build:review),
  // which differs only in allowing the labelled mock retailer session.
  webServer: [
    { command: "npm run preview", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 60_000 },
    { command: "npm run preview:review", url: "http://localhost:4174", reuseExistingServer: !process.env.CI, timeout: 60_000 }
  ],
  projects: [
    {
      name: "phone-360",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 360, height: 640 },
        isMobile: true,
        hasTouch: true
      }
    }
  ]
});
