import { expect, test, type Browser } from "@playwright/test";

const DARK = "rgb(7, 11, 20)";
const LIGHT = "rgb(245, 247, 251)";

async function canvasColour(browser: Browser, device: "light" | "dark", stored?: string): Promise<{ bg: string; meta: string | null }> {
  const context = await browser.newContext({ colorScheme: device, viewport: { width: 360, height: 640 } });
  if (stored) await context.addInitScript((v) => { localStorage.setItem("dd.preferences.v1", v); }, stored);
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const meta = await page.locator('meta[name="theme-color"]').getAttribute("content");
  await context.close();
  return { bg, meta };
}

test("defaults to the dark (night) theme even when the device prefers light", async ({ browser }) => {
  expect(await canvasColour(browser, "light")).toEqual({ bg: DARK, meta: "#070b14" });
});

test("the Light theme stays available", async ({ browser }) => {
  expect(await canvasColour(browser, "dark", JSON.stringify({ theme: "light" }))).toEqual({ bg: LIGHT, meta: "#f5f7fb" });
});

test("the System theme follows the device", async ({ browser }) => {
  const system = JSON.stringify({ theme: "system" });
  expect((await canvasColour(browser, "dark", system)).bg).toBe(DARK);
  expect((await canvasColour(browser, "light", system)).bg).toBe(LIGHT);
});

test("an English page downloads no Devanagari or Bengali font", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fonts.push(r.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(fonts.some((u) => /devanagari|bengali/.test(u))).toBe(false);
});

test("the development gallery is not part of the production build", async ({ page }) => {
  await page.goto("/_gallery");
  await expect(page.getByText("Design system gallery")).toHaveCount(0);
});
