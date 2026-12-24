# Results-only website

The Android app's screens at a normal web address, for `dear-draw.evalixon.com`. Real results only: no shops, tickets, accounts or
demo data. Code: `src/web/`, build: `vite.web.config.ts`, shared build guards: `vite.release.ts`.

```bash
export VITE_RESULTS_URL=<results files address>
npm run web                      # dist-web/
VITE_ADS_PREVIEW=1 npm run web   # striped boxes where ads would go; never upload this one
```

## Preview

`https://dd2-web-preview.dear-draw-v2.workers.dev` (Worker `dd2-web-preview`, not listed by search engines). Delete it once the real
site is live, and take its address off the results files' CORS rule.

```bash
VITE_ADS_PREVIEW=1 npm run web
node scripts/preview-worker.mjs dist-web <folder>   # then `wrangler deploy` in that folder
```

## Ads (Google AdSense)

Off unless both are set: `VITE_ADSENSE_CLIENT` (`ca-pub-` and 16 digits) and `VITE_ADSENSE_SLOT` (one responsive display unit).
The privacy page changes with them.

- One ad on Home, under the latest results, and one on a draw page, under the full result. None on empty or error pages, history,
  settings or privacy (`src/components/AdSlot.tsx`).
- Keep AdSense "Auto ads" off, so Google does not place ads elsewhere, such as next to a winning number.
- In AdSense, block gambling, betting and ticket-seller ads.
- `ads.txt` belongs on `evalixon.com`: `google.com, pub-<16 digits>, DIRECT, f08c47fec0942fa0`.
- Visitors from Europe and the UK need Google's consent message; turn it on in AdSense.

## Before it goes live

- [ ] A production address for the results files. The `r2.dev` address is for testing: Cloudflare limits it.
- [ ] The files' address must allow `https://dear-draw.evalixon.com` (R2 CORS rule: GET only)
- [ ] Owner has tried the preview

`public/sw.js` removes the offline copy the earlier website left on people's phones. Keep it for a few months.
