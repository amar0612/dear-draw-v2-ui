# FE0 — Results app, design system and application shells

**Status:** approved by the owner with modifications, 19 December 2026 (`docs/OPEN_DECISIONS.md`, FE0 approval record).
**Backend reference:** implementation plan §6.4 (`docs/audits/2026-12-14-implementation-plan.md` in `amar0612/dear-draw-v2`), owner decisions OD1, OD2, OD12, OD14, OD15, OD16.

## 1. Goal

A reviewable, tested foundation on `develop`:

- results browsing rebuilt from reviewed parts of prototype PR #2, against the public results contract v1 with labelled mock data;
- the design system (tokens, themes, typography, components, screen states);
- one shared application with Customer and Retailer experiences and their shells;
- CI that grows with the code.

FE0 completes **no** product feature beyond results browsing. Everything else in the navigation is a clearly marked "not available yet" screen.

## 2. Out of scope

Sign-in, registration, sessions or tokens; ticket entry, scanning, OCR, storage, matching or provisional acceptance; discovery, maps, location; retailer boards, stock, accounts, enquiries, devices; push notifications and alert preferences; subscriptions, prices, payments, ads; Research Lab; the Admin app; any deployment; any change to the backend repository.

## 3. Pull requests (each from its own `feature/fe0-*` branch into `develop`)

| Step | Branch | Content | Depends on |
|---|---|---|---|
| 1 | `feature/fe0-docs` | Reconcile `develop` documentation with the owner decisions; record D0–D13; this plan; the PR #2 salvage list | — |
| 2 | `feature/fe0-logo-comparison` | Side-by-side comparison of both brand-mark candidates; records the owner's D13 decision (Split D) | — |
| 3 | `feature/fe0-scaffold` | Tooling (D3), strict TypeScript, ESLint with layer rules, Vitest, Playwright smoke test at 360 px, secret scanning, CI stage 1, minimal app entry | — |
| 4 | `feature/fe0-design-system` | Tokens (light/dark), fonts, theme and text-size settings, primitives, status badges, screen-state components, contrast test, development gallery | 3 |
| 5 | `feature/fe0-contracts` | Vendored contract, generated types, Zod schemas, mock fixtures, adapters, services, provenance mapping, contract tests | 3, 4 (uses the provenance domain from 4; branched from `develop` after both merged) |
| 6 | `feature/fe0-shells` | Customer and Retailer shells, responsive navigation, session port (anonymous + labelled mock), mode switch, branch selector placeholder, placeholder tabs, i18n; the mandatory Synthetic data banner in mock mode (`docs/API_INTEGRATION.md` §4.1) | 4, 5 |
| 7 | `feature/fe0-results` | Results section in My Tickets: latest results, draw page, definition page, history; salvaged components and tests | 4, 5, 6 |
| 8 | `feature/fe0-pwa-hardening` | PWA (app shell only) with the service-worker cache test; accessibility scans; bundle budget enforcement; known-limitations document | 7 |

PRs with a dependency are opened after the earlier PR merges, or opened against `develop` with the dependency noted, so each diff stays reviewable on its own.

## 4. Exit criteria

- All CI gates for the stage pass (`docs/TESTING.md` §2).
- Every results screen implements loading, empty, error with retry, offline/cached and each draw state; provisional and mock labels as specified.
- Works at 360 × 640 on a throttled Chromium profile; Customer initial JS within budget.
- `docs/INTEGRATION_CHECKLIST.md` complete for every PR.
- Known limitations documented; the backend gap matrix shows FE0 as results browsing, design system and shells only.
