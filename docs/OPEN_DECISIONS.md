# Decision Register — Dear Draw V2 UI

Frontend decisions `D0`–`D19`. Product decisions are recorded in the backend repository (`docs/product/OWNER_DECISIONS_2026-12-14.md`) and take precedence over this register. Milestone identifiers (`FE0`, `FE1`, …) follow the backend implementation plan §4.

## Register

| ID | Status | Decision | Recorded in |
|---|---|---|---|
| D0 | **CLOSED** 19 Dec 2026 (owner) | First implementation milestone is **FE0**: rebuild results browsing on `develop` from reviewed PR #2 parts, design system, Customer and Retailer shells, mock integration with the public results contract. Scope and exclusions in `docs/FE0_PLAN.md` | `docs/FE0_PLAN.md` |
| D1 | **CLOSED** 19 Dec 2026 (owner) | Provenance wire format is the public API v1's `draw.state`, `result.verification` and `result.provenance`; mapping to the six UI statuses in `docs/ARCHITECTURE.md` §4.1 | `docs/ARCHITECTURE.md` §4.1 |
| D2 | **CLOSED** 19 Dec 2026 (owner) | Types are generated from the vendored OpenAPI contract; Zod schemas mirror them and are tested against them | `docs/API_INTEGRATION.md` §3 |
| D3 | **CLOSED** 19 Dec 2026 (owner) | Node 22 + npm; React 19, TypeScript strict, Vite; React Router; TanStack Query; CSS custom properties + CSS Modules; Zod; `vite-plugin-pwa`; `react-i18next`; `lucide-react` | `docs/ARCHITECTURE.md` §2 |
| D4 | **CLOSED** 19 Dec 2026 (owner) | Noto Sans, Noto Sans Devanagari, Noto Sans Bengali; JetBrains Mono for identifiers; self-hosted; tabular numerals | `docs/DESIGN_SYSTEM.md` §2 |
| D5 | **CLOSED** 19 Dec 2026 (owner) | Product-H palette in light and dark; gold only in the brand mark; navy primary actions; distinct icon and label per status; contrast verified by test; Lucide icons | `docs/DESIGN_SYSTEM.md` §3–4 |
| D6 | **CLOSED** 19 Dec 2026 (owner; product H) | System, Light and Dark themes are all in scope from FE0 | `docs/DESIGN_SYSTEM.md` §1 |
| D7 | **OPEN** | Authentication transport (cookie or bearer token), as determined by the backend | `docs/ARCHITECTURE.md` §6 |
| D8 | **CLOSED** 19 Dec 2026 (product I; D3) | English, Hindi, Bengali initially (English catalogue in FE0); `react-i18next`; `en-IN` number and currency formats; explicit time-zone labels; official names and ticket identifiers never altered | `docs/DESIGN_SYSTEM.md` §7 |
| D9 | **CLOSED** 19 Dec 2026 (owner) | CI tools as in `docs/TESTING.md` §2, **introduced incrementally** (stage 1: typecheck, lint, unit and contract tests, secret scanning, basic Playwright) | `docs/TESTING.md` §2 |
| D10 | **OPEN** | Charting library (Apache ECharts or Visx); decided when the customer Insights tab is built | `docs/DESIGN_SYSTEM.md` §10 |
| D11 | **OPEN** | Branch protection for `main` and `develop`, merge method, hotfix path | `docs/BRANCHING_STRATEGY.md` §1 |
| D12 | **SUPERSEDED** (OD15) | Was: where historical statistics are computed. Research Lab is removed from the customer app; customer analytics use verified data only and are specified with the Insights tab | `docs/ARCHITECTURE.md` §8 |
| D13 | **CLOSED** 19 Dec 2026 (owner) | Official brand mark is **B, Split D** (sign-in prototype `ccr-73526e46-ds8xb1` commit `c8a4b3a`). Used for the app icon, favicon, headers and brand assets. A, Ring and D, is retired as an unselected alternative. The navy design system is unchanged | `docs/DESIGN_SYSTEM.md` §8, `docs/brand/` |
| D17 | **CLOSED** 19 Dec 2026 (owner) | **The earlier prototype is restored exactly, with all its screens**, replacing the FE0 app on `develop`: home and countdown, result reveal, draw pages, provenance, history, insights, alerts, the Premium demo (map, shops, saved tickets, calls, seller screens, paid zones) and the push worker code. Copied unchanged from branch `ccr-cd041d01-3m2i62` at `1230020`; PR #2 itself is not merged. Everything stays synthetic and labelled as such. Superseded for now: the FE0 contract layer, fail-closed mapping, shells, design system (D5, D13 colour and app-icon rules, D14–D16) and Playwright suite, which remain in `develop` history. Kept: the gitleaks secret scan in CI. Details in `docs/RESTORED_PROTOTYPE.md` | `docs/RESTORED_PROTOTYPE.md` |
| D18 | **SUPERSEDED** by D19 | **Fonts: option B.** Noto Sans for all text and headings, with Noto Sans Devanagari and Noto Sans Bengali for Hindi and Bengali; JetBrains Mono for ticket numbers, results and figures. Replaces Manrope, Sora and Geist Mono from the restored prototype (D17). Fonts are self-hosted from `@fontsource-variable`; each script loads only when text in it appears on screen | `src/main.tsx`, `src/styles/tokens.css` |
| D19 | **CLOSED** 20 Dec 2026 (owner) | **Fonts: Plus Jakarta Sans + IBM Plex Mono** (font samples 2, set 3). Plus Jakarta Sans for all text and headings; IBM Plex Mono for ticket numbers, results and figures, falling back to Plus Jakarta Sans for the rupee sign. Hindi and Bengali keep Noto Sans Devanagari and Noto Sans Bengali (D18). Self-hosted from `@fontsource-variable/plus-jakarta-sans` and `@fontsource/ibm-plex-mono` (weights 400–700); Latin and Latin Extended are precached, other scripts load on demand | `src/main.tsx`, `src/styles/tokens.css`, `vite.config.ts` |
| D20 | **OPEN** for the Android app stage (owner, 20 Dec 2026) | **Block screenshots where the platform allows it.** A website cannot block screenshots or screen recording, so nothing is added to the web app (no fake deterrents). When the app is packaged for Android, set `FLAG_SECURE` on the window: blocks screenshots and screen recording and hides the app in recent apps. Apply at least to sign-in, My ledger and the Shop ledger; owner to confirm whether to apply it app-wide | Android wrapper (not yet created) |
| D21 | **DECIDED** (owner, 20 Dec 2026) | **Public demo site before the API exists.** `dear-draw.evalixon.com` serves a labelled demo: `npm run build` (mode `production`) with the default `VITE_DATA_MODE=mock`, the Synthetic data banner on every screen, no `VITE_MOCK_SESSION`, no API, push or sign-in backend. Source maps are not uploaded. It is a demo, not production: the API safeguard in `INTEGRATION_CHECKLIST.md` §5 applies when a public API host is approved, and the site then switches to `api` mode. Hosted on a Cloudflare Pages project in the evalixon.com account, uploaded by the owner | `INTEGRATION_CHECKLIST.md` §5 |
| D22 | **DECIDED** (owner, 20 Dec 2026) | **Live results on dear-draw.evalixon.com; ends the D21 demo.** The site is built with `npm run build`, `VITE_DATA_MODE=api` and `VITE_API_BASE_URL=https://dd2-api-staging.dear-draw-v2.workers.dev` (backend `docs/LIVE_RESULTS_STAGING.md`: staging results API, CORS for `https://dear-draw.evalixon.com` and `https://dear-draw.pages.dev`, rate limited). Results come from Sambad through the backend and are labelled Provisional until a second source corroborates them; 6 PM shows no result until a source is established. No mock data, no Synthetic banner, no `VITE_MOCK_SESSION`. Source maps are not uploaded | backend `LIVE_RESULTS_STAGING.md`; `INTEGRATION_CHECKLIST.md` §5 |

## FE0 approval record (19 December 2026)

Approved by the owner, with modifications, on review of the FE0 plan:

1. D3, D4 and D5 as proposed.
2. D9, implemented incrementally.
3. Results live inside the **My Tickets** tab of the Customer experience.
4. Mock data is labelled "Mock fixture" (`MOCK_FIXTURE`), with a secondary "simulates: …" note.
5. Outdated `develop` documentation is reconciled with the owner decisions (this change).
6. One shared frontend architecture with separate Customer and Retailer experiences, not two applications.
7. Mobile-first Android performance: 360 px screens, low-end devices, slow networks.
8. Discovery, ticket management, retailer operations and authentication stay extensible but are not implemented in FE0.
9. No logo is chosen yet (D13).
10. Work proceeds on `feature/fe0-*` branches targeting `develop`.

Implementation rules: no changes to the backend repository; PR #2 is not merged; no authentication, ticket persistence, discovery, retailer backend or payments; no invented schedules, shops, prices or results; owner decisions are the highest authority.
