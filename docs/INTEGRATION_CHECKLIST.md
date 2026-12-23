# Integration Checklist — Dear Draw V2 UI

Use before merging each FE0 pull request, and before any later integration with live backend APIs.

## 1. Isolation

- [ ] All changes are confined to `amar0612/dear-draw-v2-ui`; nothing in `amar0612/dear-draw-v2`, databases, Supabase, Cloudflare, auth configuration or production infrastructure was touched.
- [ ] No deployment and no scheduled GitHub Actions workflow was added.
- [ ] Prototype PR #2 was not merged; anything taken from it is listed in `docs/PR2_SALVAGE.md` and arrived with its tests.
- [ ] The change stays within the approved milestone (`docs/FE0_PLAN.md`): no sign-in, ticket storage, discovery, retailer operations, notifications, ads or payments.
- [ ] Every decision the change depends on is recorded as closed in `docs/OPEN_DECISIONS.md`.

## 2. Contract

- [ ] Only endpoints and fields present in a vendored contract are used.
- [ ] `contracts/openapi-v1.json` matches the hash and backend commit in `contracts/README.md`; generated types are current.
- [ ] Zod schemas and mock fixtures validate against the contract.

## 3. Provenance and data honesty

- [ ] The six provenance statuses are used exactly as defined in `docs/ARCHITECTURE.md` §4; unknown values map to `UNKNOWN`, never to verified.
- [ ] The frontend never computes, infers or declares results or verification.
- [ ] Provisional results show "Provisional · Unverified".
- [ ] No numbers are shown for `under_review` or `withheld` draws, from any source or cache.
- [ ] Every mock record carries `MOCK_FIXTURE`; the Synthetic data banner meets `docs/API_INTEGRATION.md` §4.1 on every route of both shells; mock data mirrors the registry's real state (6 PM paused, no schedule).
- [ ] Mock fixture dates are never shown as "Today", "Latest" or "Updated …" and never get a freshness stamp (`docs/ARCHITECTURE.md` §4.2).
- [ ] No invented schedules, results, shops, stock, prices, plans or reward rates anywhere, including placeholders.

## 4. Experience and quality

- [ ] One shared application: Customer and Retailer are experiences inside it, with server-decided capabilities and no client-side permission decisions.
- [ ] Works at 360 × 640 without horizontal scrolling; touch targets ≥ 44 px.
- [ ] Every screen implements the states it can reach (loading, empty, error with retry, offline/cached, stale, read-only, not available).
- [ ] Contrast, keyboard, focus, reduced-motion and screen-reader requirements in `docs/DESIGN_SYSTEM.md` §7 are met.
- [ ] Strings go through i18n; official names and ticket identifiers are never altered.
- [ ] The service worker, if enabled, precaches the app shell only and never caches API responses or private data.
- [ ] No Supabase SDK, database access, service-role key or backend secret in the repository or the build.
- [ ] All CI gates active for the current stage (`docs/TESTING.md` §2) pass.

## 5. Deployment safeguards (before any deployment)

No deployment exists in FE0. These must hold in the deployment pipeline before the first one (security review of PR #9, 19 December 2026):

> **Demo site (D21).** Until a public API host is approved, `dear-draw.evalixon.com` is a labelled demo built with `npm run build` in the default `mock` mode, with the Synthetic data banner visible and without source maps. The first safeguard below applies to it now. The second applies from the moment the site stops being a demo.
>
> **Live site (D22, 20 December 2026).** The demo has ended: the site is built with `VITE_DATA_MODE=api` and the approved host `https://dd2-api-staging.dear-draw-v2.workers.dev`. Both safeguards below now apply.

- [ ] **Production builds reject review settings.** The deployed artefact comes from `npm run build` (Vite mode `production`), never from `npm run build:review`, `--mode review` or `dist-review/`. The pipeline fails if the build environment sets `VITE_MOCK_SESSION=enabled`, or if the built settings (`import.meta.env`) contain `VITE_MOCK_SESSION` or a `MODE` other than `production`. Without this, `?session=mock-retailer` could grant the labelled mock retailer session in a deployed build.
- [ ] **Production sets the data source explicitly.** The pipeline sets `VITE_DATA_MODE=api` and an approved `VITE_API_BASE_URL` (https, agreed with the backend owner together with its CORS origin; backend `PUBLIC_API.md` §8). It fails if either is missing. The default mode is `mock`, so a build without them would serve labelled synthetic fixtures; with `api` and no valid host, the app fails closed and shows no data.
