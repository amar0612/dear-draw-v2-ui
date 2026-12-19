# Dear Draw V2 UI

Public frontend for Dear Draw V2, Release 1: published Nagaland Dear 1 PM and
8 PM results with verification status, draw state and source provenance.

> **Status:** foundation (M2). Runs on **synthetic mock data** only. No API
> host is approved yet, and nothing is deployed. Mock numbers are not real
> lottery results and are labelled as synthetic on every page.

## Stack

React 19 · TypeScript (strict) · Vite 8 · React Router · TanStack Query ·
`vite-plugin-pwa` (Workbox) · Vitest + Testing Library · ESLint (typescript-eslint).
Fonts are self-hosted through Fontsource (no CDN).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5173 (mock data) |
| `npm run build` | Type-check and build to `dist/` with the service worker |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm test` | Unit and UI tests |
| `npm run api:types` | Regenerate `src/api/generated/schema.ts` from `contract/openapi-v1.json` |
| `npm run api:check` | Fail if generated types drift from the contract |
| `npm run verify` | All of the above, as CI runs it |

## Data source

The backend contract (`contract/openapi-v1.json`, pinned in `contract/README.md`) is the source of truth.

| `VITE_DATA_MODE` | Behaviour |
|---|---|
| `mock` (default) | In-browser synthetic API. Persistent "Synthetic demo data" banner; result boards carry a *Synthetic* tag; source names are fictional. |
| `api` | `fetch` against `VITE_API_BASE_URL`. **Do not use until a host is approved.** With no host it fails closed with "Results service not configured", never falling back to mock data. |

Mock scenarios for exercising UI states (mock mode only): append
`?mock=empty`, `?mock=unavailable`, `?mock=error`, `?mock=slow` or
`?mock=default` to any URL. The choice persists for the tab session.

## Architecture

```
contract/                 vendored OpenAPI 3.1 contract (source of truth)
src/api/                  transport only, no UI
  client.ts               DearDrawApi: one method per operationId
  http.ts                 fetch implementation; errors -> ApiError kinds
  mock/                   synthetic dataset + contract-faithful mock client
  config.ts               picks mock / api at startup
  context.tsx, queries.ts React context + TanStack Query hooks (cursor walks)
src/domain/               pure rules, no React
  drawView.ts             the only path from a response to numbers on screen
  labels.ts, time.ts, …   copy, IST formatting, filter validation
src/components/           presentational components
src/pages/                routes
src/app/                  App, routes, PWA update prompt
```

Components never import a concrete client (enforced by ESLint
`no-restricted-imports`); they read data through the hooks in `src/api/queries.ts`.

### Integration rules enforced

- **Draw state:** `toDrawView` returns a result only when `draw.state` is
  `published` *and* a result for that same draw is present. Every other state
  renders a state panel; components have no result to render. Tested for all
  five non-published states with a result deliberately injected.
- **Verification:** shown on every result. Only the exact value `verified` is
  displayed as verified; anything else is shown as provisional.
- **Provenance:** approved sources, established by/at (in the draw's time zone),
  basis, version (with a note when > 1), observation count including those from
  unapproved sources, payload hash.
- **Tiers:** rendered in array order with API labels; positions only for
  `ordered` tiers.
- **Cursors:** `next_cursor` is passed back unchanged with the same filters;
  the walk stops at `null`. A filter change starts a new walk.
- **Errors:** 400/404/503/500 and network failures map to neutral copy; API
  messages are not shown. A failed refetch shows the error rather than stale
  numbers.
- **No result caching in the service worker:** it precaches the app shell only;
  `/v1/*` is `NetworkOnly`.

## Routes

| Path | Screen | API calls |
|---|---|---|
| `/` | Dashboard: today's 1 PM, 6 PM and 8 PM draw state, latest published, recent results, legend | definitions, draws/{today}, results/latest, results?limit=6 |
| `/results/:definitionId` | Draw page: today, latest full result with provenance, earlier results | definitions, draws/{today}, results/latest?definition, results?definition |
| `/draws/:drawId` | One draw (deep link), any state; previous/next day | draws/{id} |
| `/history` | Explorer: draw + date filters, quick ranges, cursor "Load more", open a draw by date | definitions, results?definition&from&to&cursor |
| `/numbers/:entry` | Number history: every published result where this exact entry appears (tier, draw, date, time, verification), timeline | results?limit=100, cursor walk |
| `/insights` | Number search, 4-digit heat grid, most frequent entries, back-to-back repeats, longest runs | results?from&definition&limit=100, cursor walk (capped at 2,000) |
| `/about` | How verification, states and provenance work | — |

## Live features

- **Countdown:** time to the next scheduled draw, computed only from the schedule in `GET /v1/draw-definitions` (local time, weekdays, `effective_from`, time zone). It says when a draw is due, never what its result is.
- **Live updates:** while today's draw is due but not yet published, the dashboard card and the draw page re-poll `GET /v1/draws/{id}` every 30 s, and stop once the draw leaves `pending`.
- **Number reveal:** published entries animate in character by character. Only the real characters are ever drawn, with no random "rolling" digits, so no frame shows a wrong number. Screen readers get the whole value, and the animation is off with reduced motion.
- **Number history:** `/numbers/:entry` scans `GET /v1/results` 100 at a time with the opaque cursor and states how much history it covered. It lists exact matches, or with `?match=ending` every entry with the same last four digits. No prize rules are applied.

- **Draw moment:** when a draw goes from awaiting to published while you watch, a full-screen sequence reveals the tiers from last to first and ends on the 1st prize. It can be skipped, closed with Esc, and replayed from any published draw page. It only ever receives a published result.
- **Realtime push:** `src/api/realtime.ts` carries "draw X changed" events (no numbers); the UI then refetches through the contract. The mock pushes; API mode polls until the backend adds a stream (`docs/REALTIME_PROPOSAL.md`). Try `?mock=live`: the next draw is due about 12 s after load and publishes 15 s later.
- **Provenance trail:** an animated path from approved sources, through observations and the canonical version, to the published verification.
- **Insights and search:** descriptive statistics only, always shown with a note that every draw is independent. Search and history use exact entry matches; no prize rules are applied.

- **Warm numbers:** every number on a result sheet is coloured by how often its last four digits won before that draw, weighted by prize tier, and ranked against the other numbers on the sheet. A number that was once a 1st prize gets an animated fire border. Tap a warm number for a pop-up of its past wins (prize, entry, date, draw time, verification); each row opens that day's full result sheet with the number highlighted.
- **Result alerts:** a bell in the sidebar and top bar. In mock mode it is a local demo; with `VITE_PUSH_URL` and `VITE_VAPID_PUBLIC_KEY` it uses the push worker in `workers/push` (Cloudflare free plan, not deployed). On iPhone and iPad it works once the app is added to the Home Screen.

## Out of scope (Release 1)

Authentication, prize-rule ticket checking, Research Lab, operations dashboard, other
states, direct Supabase/database access, V1 integration, deployment and DNS.

## Premium demo (`/premium`)

A clickable demo of the seller and customer features. Everything in it is
synthetic and stays in the browser: no account, server or payment.

- **Map:** MapLibre GL with free OpenFreeMap tiles (OpenStreetMap data, no
  key). The demo shops are made up and placed around the towns of Cooch Behar district, West Bengal. If
  WebGL or the tiles are unavailable, a drawn map is shown instead. The map
  code is lazy-loaded and kept out of the offline cache.
- **Offline district map:** `node scripts/build-map-pack.mjs` downloads the
  Cooch Behar district's OpenStreetMap tiles (zoom 5–14, every road and
  lane), label fonts and map icons into `public/map/` (about 20 MB, not
  committed). When that folder is present the app draws the map from it,
  with no tile server: this is what makes streets show inside the claude.ai
  preview, which blocks other sites. Without it, live OpenFreeMap tiles are used.
- **Private calls:** customers never see a shop's phone number. "Call in
  app" and "Ask them to call me" stand in for real masked calling, which
  needs a calling service and a server (not built). The demo shows the call
  screen and says no call is made.
- **Seller voice search:** uses the browser's speech recognition (Chrome,
  Edge, Samsung Internet; `en-IN`). Typing works everywhere. "Mark sold"
  vibrates on Android; iPhone browsers have no vibration.
- **Live data:** demo shops sell numbers as the draw nears, refreshed every
  15 s. A seller's changes reach the customer view at once, and other open
  tabs through the `storage` event.
