# Dear Draw result alerts (push worker)

A Cloudflare Worker that sends a Web Push notification when a Nagaland Dear
result is published. It runs on the **Workers free plan** with **D1** for
storage. **It is not deployed.**

## How it works

1. The app asks the browser for a push subscription and sends it, with the
   chosen draws (`nl-dear-1pm`, `nl-dear-6pm`, `nl-dear-8pm`), to `PUT /subscriptions`.
2. A cron trigger runs every 2 minutes around draw time and reads
   `GET /v1/results/latest` from the public Dear Draw API (the contract
   endpoint; nothing new is needed on the backend).
3. A result first seen within 6 hours of its draw opens a job. Each run sends
   up to `BATCH_SIZE` notifications, resuming from where the previous run
   stopped. Subscriptions the push service reports gone (404/410) are deleted.

Notifications never contain numbers: "Nagaland Dear 1 PM result is out",
with "Verified" or "Provisional", and a link to the result page. A sent
notification cannot be corrected, but the page always shows the current state.

## Cost

| Part | Free allowance | This worker |
| --- | --- | --- |
| Workers requests | 100,000 a day | ~180 cron runs plus sign-ups |
| Subrequests per run | 50 | 1 API read + up to 45 pushes |
| CPU per run | 10 ms | pushes are encrypted with native WebCrypto |
| D1 | 5 GB, 5M reads and 100k writes a day | a few rows per run |
| Browser push services (Google, Mozilla, Microsoft, Apple) | free | — |

At 40 pushes per run, every 2 minutes, one result reaches about **1,200
subscribers within an hour**. Beyond a few thousand subscribers, the
Workers Paid plan ($5 a month) removes the per-run limits.

**iPhone and iPad:** Web Push is free there too. Apple charges nothing and no
developer account is needed. It works only once the app is added to the Home
Screen (iOS 16.4 or later); the app explains this in the alerts panel.

## Deploying (needs approval)

Requires an approved API host and the owner's Cloudflare account.

```sh
cd workers/push
npm install
npm run vapid                       # prints a key pair: keep the private key secret
npx wrangler d1 create dear-draw-push   # put the id in wrangler.toml
npm run db:remote
npx wrangler secret put VAPID_PRIVATE_KEY
# Edit wrangler.toml: API_BASE_URL, ALLOWED_ORIGINS, VAPID_PUBLIC_KEY, VAPID_SUBJECT
npm run deploy
```

Then build the app with `VITE_PUSH_URL=https://dear-draw-push.<account>.workers.dev`
and `VITE_VAPID_PUBLIC_KEY=<public key>`.

## Endpoints

- `GET /health`: `{ ok, vapid_public_key, topics }`
- `PUT /subscriptions`: `{ subscription: PushSubscriptionJSON, topics: string[] }`
- `DELETE /subscriptions`: `{ endpoint }`

Requests from origins not in `ALLOWED_ORIGINS` are refused. Endpoints must be
HTTPS URLs on a known push service, so the worker cannot be used to send to
other hosts. Bodies over 4 KB are refused and subscriptions are capped at
`MAX_SUBSCRIPTIONS`.

## Tests

From the repository root, `npm test` covers the encryption (decrypted by the
independent `http_ece` library), VAPID signatures, the endpoints, the
scheduled run and the service worker handler. With `npm install` done in this
folder, the D1 queries also run against a real local D1.
