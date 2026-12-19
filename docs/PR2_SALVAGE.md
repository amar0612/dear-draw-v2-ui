# Prototype PR #2: keep, refactor, discard

Source: branch `ccr-cd041d01-3m2i62` (PR #2, "M2: Release 1 frontend foundation (synthetic mock data)"), reviewed against the owner decisions. Based on the backend implementation plan §6.4, with additions from code review on 19 December 2026.

PR #2 is **not merged** (OD1, OD2). Files are carried over one by one, reviewed and adapted to `docs/ARCHITECTURE.md`, each with its tests. Nothing ported counts as a finished product feature until it passes the FE0 exit criteria.

## Keep (review, then move)

| PR #2 file(s) | Destination | Notes |
|---|---|---|
| `src/api/client.ts`, `http.ts`, `errors.ts`, `queries.ts` | `src/adapters/`, `src/services/`, feature hooks | Split into port, adapter and service; add Zod validation at the boundary |
| `src/api/mock/mockClient.ts`, `scenario.ts`, `prng.ts` | `mocks/`, `src/adapters/mock/` | Drop the `live` scenario (no realtime contract) |
| `src/domain/drawId`, `drawView`, `labels`, `time`, `schedule`, `historyFilters` + tests | `src/features/results/`, `src/i18n/` | Labels move into the i18n catalogue; "Provisional" becomes "Provisional · Unverified" (OD14) |
| `ResultBoard`, `ResultRow`, `PublishedResult`, `DrawStatePanel`, `ProvenancePanel`, `ProvenanceTrail`, `Badges`, `Legend`, `PageHead`, `IndependenceNote` | `src/features/results/`, `src/components/` | Restyled with design-system tokens and CSS Modules |
| `Countdown`, `NextDrawHero`, `DrawSpotlight` | `src/features/results/` | Registry-driven; paused definitions with no schedule show no countdown |
| `MockBanner`, `HealthIndicator`, `UpdatePrompt` | `src/layouts/`, `src/app/` | |
| `AboutPage` | Profile → "How results work" | Copy reviewed |
| `src/test/contract.ts`; state and provisional tests from `ui.test.tsx`, `live.test.tsx` | `test/` | Extended with Zod checks |
| `vite.config.ts` PWA block (without the OCR plugin), test setup, ESLint base | config | PWA enabled only with the service-worker cache test |
| `BrandMark` (Split D geometry, from `icons.tsx`; same as the sign-in prototype) | `src/components/BrandMark.tsx`, favicon, app icons | D13: Split D chosen. PR #2's earlier Ring and D mark is retired |

## Refactor

| PR #2 file(s) | Change |
|---|---|
| `src/api/config.ts` | Remove push alerts and mock realtime; mock is the default; API mode without a host fails closed |
| `src/api/mock/dataset.ts` | **Invents a daily 18:00 schedule for 6 PM.** The backend registry has `nl-dear-6pm` paused with no schedule, and inventing schedules is forbidden: mock 6 PM as `paused`, `schedule: null` |
| `src/app/release.ts` | Hardcodes three draws including 6 PM; replace with the definitions returned by `GET /v1/draw-definitions`. Draw colour identity by position, not by id |
| `src/app/routes.tsx`, `src/components/layout/AppShell.tsx` | Rebuilt as the shared router with Customer and Retailer shells (OD1) |
| Dashboard, Definition, Draw and History pages | Split into `features/results` (logic) and `pages/` (route composition) |
| `LiveNumber`, `DrawMoment`, `Reel`, `LiveTicker` | Allowed as "richer motion for meaningful events" with reduced-motion paths and tests; ported only if within the performance budget |
| `src/premium/haptics.ts`, `components/Sheet.tsx` | Generic primitives |
| `src/premium/ocr.ts`, `receipt.ts`, `voice.ts` | **Parked** in PR #2 for later ticket (FE3) and stock (FE6) work; not ported in FE0 |
| `src/styles/tokens.css` | Superseded by D5 tokens |

## Discard (not carried forward)

| PR #2 file(s) | Reason |
|---|---|
| `src/premium/zones.ts`, `geo.ts`, `store.ts`, `world.ts`, `useWorld.ts`, `DemoMap`, `RealMap`, `AreaMap`, `mapPack.ts`, `scripts/build-map-pack.mjs`, demo shops | 5 km radius and paid zones contradict OD12; discovery is out of scope |
| `SellerPage`, `ManualStock`, `ShopStatus`, `autoOffline`, `availability`, `live`, `CallRequests`, `CallSheet`, `sellerFind`, `VoiceFinder`, `ReceiptReview`, `ShopSheet`, `LivePulse`, `DemoNotice`, `PremiumHome`, `ExplorePage` | Seller Desk is rebuilt as the Retailer experience (OD1); calls are Phase 2 with WebRTC |
| `warmth`, `heat`, `insights`, `HeatGrid`, `Flames`, `HitPopup`, `HitTimeline`, `NumberSearch`, `NumberPage`, `numberHistory`, `useHitIndex`, `InsightsPage` | Experimental number analysis stays internal (OD15) |
| `src/saved/*`, `SavedPage`, `SheetSearch`, `sheetSearch` | Saved numbers are evaluated separately (OD1) |
| `src/push/*`, `workers/push/*`, `AlertsControl` | Notifications wait for the backend notification module (F6) |
| `SERIES_NUMBERS`, `SERIES_LETTERS` in `release.ts` | Invented ticket series |
| `src/styles/global.css` (5,198 lines) | Replaced by tokens and CSS Modules |
| Manrope, Sora and Geist Mono fonts | No Devanagari or Bengali (D4) |
| tesseract.js, MapLibre | Not needed in FE0 |
| `docs/screenshots/*` | Remain in PR #2 for reference |

The sign-in prototype (`ccr-73526e46-ds8xb1`) is a reference for later sign-in work only; nothing is ported in FE0.
