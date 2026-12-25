# Visitor counter

Counts "viewing now" and total visits for the website. Owner go-ahead, 25 December 2026. Staging name: `dd2-visitors-staging`.

- **Viewing now:** open pages that called in the last 4 minutes. A page calls when opened and every 3 minutes while it is on screen.
- **Visits:** one per browser per day (India's date). The browser remembers only today's date.
- **Kept:** totals only. Each tab's random id is held in memory and never saved here (the browser drops it when the tab closes); no names, no cookies, no internet addresses.
- **Each website address has its own count**, so the preview never adds to the real site.
- **Free plan:** daily requests are shared with the results API. After 30,000 calls in a day, pages are told not to call again that day.
- **Not exact:** a determined person could inflate the total. Do not use it for payments or advertisers.

`GET /v1/visitors` reads, `POST /v1/visitors` with `<page id>` or `<page id> first` counts. The website shows a number only above its
minimum (`src/visitors/`), and hides the line if the counter fails.

Deploy with `wrangler deploy` in this folder.
