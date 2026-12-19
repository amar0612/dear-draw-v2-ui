import { expect, test } from "@playwright/test";

test("follows the device's dark preference in the System theme", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 360, height: 640 } });
  const page = await context.newPage();
  await page.goto("/");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(7, 13, 31)");
  await context.close();
});

test("uses the light theme when the device prefers light", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "light", viewport: { width: 360, height: 640 } });
  const page = await context.newPage();
  await page.goto("/");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(245, 247, 251)");
  await context.close();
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
