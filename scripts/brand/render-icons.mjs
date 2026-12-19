// Renders the PNG app icons from the Split D geometry (D13). Run when the
// mark or tile colour changes: node scripts/brand/render-icons.mjs
// Needs Playwright's Chromium. Output: public/icons/*.png
import { chromium } from "@playwright/test";
const TOP = "M12 16H40A32 32 0 0 1 72 48H12Z";
const BOTTOM = "M28 54H88A32 32 0 0 1 56 86H28Z";
const NAVY = "#0b1530";

// "any" icons: rounded tile like the favicon. Maskable: full-bleed square with
// the mark inside the 80 % safe zone. Apple touch: full square (iOS rounds it).
const icons = [
  { file: "icon-192.png", size: 192, rounded: true, mark: 0.75 },
  { file: "icon-512.png", size: 512, rounded: true, mark: 0.75 },
  { file: "icon-maskable-512.png", size: 512, rounded: false, mark: 0.6 },
  { file: "apple-touch-icon.png", size: 180, rounded: false, mark: 0.7 }
];

function svg({ size, rounded, mark }) {
  const inset = ((1 - mark) / 2) * 100;
  const scale = mark;
  const r = rounded ? 22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
    <rect width="100" height="100" rx="${r}" fill="${NAVY}"/>
    <g transform="translate(${inset} ${inset}) scale(${scale})" fill="#ffffff"><path d="${TOP}"/><path d="${BOTTOM}"/></g></svg>`;
}

(async () => {
  const browser = await chromium.launch();
  for (const icon of icons) {
    const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg(icon)}</body></html>`);
    await page.locator("svg").screenshot({ path: `public/icons/${icon.file}`, omitBackground: true });
    await page.close();
  }
  await browser.close();
})();
