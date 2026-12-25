# Website with ads

`dear-draw.evalixon.com` is the full website: every page stays. Ads are only added to it. Owner decision, 24 December 2026.

## Ads (Google AdSense)

Off unless both are set at build time: `VITE_ADSENSE_CLIENT` (`ca-pub-` and 16 digits) and `VITE_ADSENSE_SLOT` (one responsive
display unit). `VITE_ADS_PREVIEW=1` draws striped boxes in their place; never upload that build to the real site.

- One ad on Home, under the latest results, and one on a draw page, under the full result (`src/components/AdSlot.tsx`). None on
  empty or error pages.
- One at the end of History, Insights and a number's page, only after 4 taps in the visit, and added when the page next changes.
- None on the shop, sign-in and settings pages: they are forms, not reading pages.
- Full-screen ads between pages: only Google's own "vignette" format, which Google spaces out itself. Never our own pop-up, and
  never an ad that opens because of a tap. If used, turn on vignettes alone under Auto ads and check them on this site first.
- Keep every other AdSense "Auto ads" format off, so Google does not place ads elsewhere, such as next to a winning number.
- In AdSense, block gambling, betting and ticket-seller ads.
- `ads.txt` belongs on `evalixon.com`: `google.com, pub-<16 digits>, DIRECT, f08c47fec0942fa0`.
- The privacy page (`src/pages/PrivacyPage.tsx`) already covers Google's ads and cookies. Before the first ad:
  turn on Google's consent message for visitors from Europe and the UK.

## Results source

`VITE_RESULTS_URL` makes the website read the published results files instead of the API, so many visitors at draw time cost nothing.
`build:live` still uses the API: the files' `r2.dev` address is for testing only and needs a permanent one first.

## Preview

`https://dd2-web-preview.dear-draw-v2.workers.dev` (Worker `dd2-web-preview`, not listed by search engines).

```bash
VITE_ADS_PREVIEW=1 VITE_DATA_MODE=api VITE_RESULTS_URL=<files address> npx vite build --outDir dist-live --sourcemap false
node scripts/preview-worker.mjs dist-live <folder>   # then `wrangler deploy` in that folder
```

## Official sheet check on the admin page

`/settings/administration` shows the daily check against the official sheets (backend `tools/gazette-verify`), read from
`VITE_CHECKS_URL`. A missing sheet is listed after two tries; differing numbers at once. The admin sign-in is not open yet, so anyone
who knows the address can see this card. It holds draws, outcomes and times only.

## Visitor numbers

Home shows "viewing now" from 10 people and total visits from 1,000 (`src/visitors/VisitorLine.tsx`); the admin page always shows the
real numbers. Rules and limits: `workers/visitors/README.md`. `VITE_VISITORS_PREVIEW=1` shows small numbers too, for the preview only.
