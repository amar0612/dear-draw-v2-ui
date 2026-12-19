import { expect, test, type Page } from "@playwright/test";

const REVIEW = "http://localhost:4174";
const CUSTOMER_ROUTES = ["/", "/tickets", "/insights", "/alerts", "/profile", "/nowhere"];
const RETAILER_ROUTES = ["/retailer", "/retailer/shops", "/retailer/stock", "/retailer/accounts", "/retailer/profile"];

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectBanner(page: Page, viewportWidth = 360) {
  const banner = page.getByRole("complementary", { name: "Synthetic data" });
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("not real draw results");
  const box = await banner.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= viewportWidth + 0.5).toBe(true);
}

test.describe("Customer shell (production build)", () => {
  for (const path of CUSTOMER_ROUTES) {
    test(`${path}: banner, landmarks, bottom tab bar, no overflow at 360 px`, async ({ page }) => {
      await page.goto(path);
      await expectBanner(page);
      await expect(page.getByRole("main")).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Customer navigation" });
      await expect(nav).toBeVisible();
      const box = await nav.boundingBox();
      expect(box?.width).toBeGreaterThan(350); // bottom bar spans the width
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(640, 0);
      await noHorizontalScroll(page);
    });
  }

  test("the banner stays visible and nothing overflows at 200 % text", async ({ page }) => {
    await page.goto("/profile");
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await expectBanner(page);
    await noHorizontalScroll(page);
  });

  test("tab targets are at least 48 px tall", async ({ page }) => {
    await page.goto("/");
    for (const link of await page.getByRole("navigation", { name: "Customer navigation" }).getByRole("link").all()) {
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    }
  });

  test("ignores ?session=mock-retailer and never downloads retailer code", async ({ page }) => {
    const scripts: string[] = [];
    page.on("request", (r) => { if (r.resourceType() === "script") scripts.push(r.url()); });
    await page.goto("/retailer?session=mock-retailer");
    await expect(page.getByRole("heading", { level: 1, name: "Retailer tools are not available" })).toBeVisible();
    await expect(page.getByTestId("mode-switch")).toHaveCount(0);
    await expect(page.getByTestId("mock-session-notice")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect(scripts.filter((u) => /RetailerApp/.test(u))).toEqual([]);
  });

  test("navigates between tabs without a full reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Customer navigation" }).getByRole("link", { name: "My Tickets" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "My Tickets" })).toBeFocused();
    await expect(page).toHaveTitle("My Tickets · Dear Draw");
  });
});

test.describe("navigation by screen size", () => {
  for (const [width, kind] of [[768, "rail"], [1280, "sidebar"]] as const) {
    test(`${width} px: ${kind}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto("http://localhost:4173/");
      const box = await page.getByRole("navigation", { name: "Customer navigation" }).boundingBox();
      expect(box?.x).toBe(0);
      expect(box?.height).toBeGreaterThan(500);
      if (kind === "rail") expect(box?.width).toBeLessThan(120);
      else expect(box?.width).toBeGreaterThan(200);
      await expectBanner(page, width);
      await context.close();
    });
  }
});

test.describe("Retailer shell (review build, labelled mock session)", () => {
  test.use({ baseURL: REVIEW });

  for (const path of RETAILER_ROUTES) {
    test(`${path}: banner, mock-session label, retailer tabs, no overflow`, async ({ page }) => {
      await page.goto(`${path}?session=mock-retailer`);
      await expectBanner(page);
      await expect(page.getByTestId("mock-session-notice")).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Retailer navigation" })).toBeVisible();
      await expect(page.getByTestId("branch-selector")).toBeDisabled();
      await noHorizontalScroll(page);
    });
  }

  test("the session survives navigation and reload in the same tab, and the mode switch works", async ({ page }) => {
    await page.goto("/?session=mock-retailer");
    await page.reload();
    await page.getByRole("link", { name: "Switch to the Retailer experience" }).click();
    await expect(page.getByRole("navigation", { name: "Retailer navigation" })).toBeVisible();
    await page.getByRole("link", { name: "Switch to the Customer experience" }).click();
    await expect(page.getByRole("navigation", { name: "Customer navigation" })).toBeVisible();
  });
});
