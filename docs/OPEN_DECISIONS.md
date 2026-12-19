# Decision Register — Dear Draw V2 UI

Frontend decisions `D0`–`D16`. Product decisions are recorded in the backend repository (`docs/product/OWNER_DECISIONS_2026-12-14.md`) and take precedence over this register. Milestone identifiers (`FE0`, `FE1`, …) follow the backend implementation plan §4.

## Register

| ID | Status | Decision | Recorded in |
|---|---|---|---|
| D0 | **CLOSED** 19 Dec 2026 (owner) | First implementation milestone is **FE0**: rebuild results browsing on `develop` from reviewed PR #2 parts, design system, Customer and Retailer shells, mock integration with the public results contract. Scope and exclusions in `docs/FE0_PLAN.md` | `docs/FE0_PLAN.md` |
| D1 | **CLOSED** 19 Dec 2026 (owner) | Provenance wire format is the public API v1's `draw.state`, `result.verification` and `result.provenance`; mapping to the six UI statuses in `docs/ARCHITECTURE.md` §4.1 | `docs/ARCHITECTURE.md` §4.1 |
| D2 | **CLOSED** 19 Dec 2026 (owner) | Types are generated from the vendored OpenAPI contract; Zod schemas mirror them and are tested against them | `docs/API_INTEGRATION.md` §3 |
| D3 | **CLOSED** 19 Dec 2026 (owner) | Node 22 + npm; React 19, TypeScript strict, Vite; React Router; TanStack Query; CSS custom properties + CSS Modules; Zod; `vite-plugin-pwa`; `react-i18next`; `lucide-react` | `docs/ARCHITECTURE.md` §2 |
| D4 | **CLOSED** 19 Dec 2026 (owner) | Noto Sans, Noto Sans Devanagari, Noto Sans Bengali; JetBrains Mono for identifiers; self-hosted; tabular numerals | `docs/DESIGN_SYSTEM.md` §2 |
| D5 | **CLOSED** 19 Dec 2026 (owner); amended by D15 | Product-H palette in light and dark; gold only in the brand mark (amended: gold also for winning numbers and highlights, D15); navy primary actions; distinct icon and label per status; contrast verified by test; Lucide icons | `docs/DESIGN_SYSTEM.md` §3–4 |
| D6 | **CLOSED** 19 Dec 2026 (owner; product H) | System, Light and Dark themes are all in scope from FE0 | `docs/DESIGN_SYSTEM.md` §1 |
| D7 | **OPEN** | Authentication transport (cookie or bearer token), as determined by the backend | `docs/ARCHITECTURE.md` §6 |
| D8 | **CLOSED** 19 Dec 2026 (product I; D3) | English, Hindi, Bengali initially (English catalogue in FE0); `react-i18next`; `en-IN` number and currency formats; explicit time-zone labels; official names and ticket identifiers never altered | `docs/DESIGN_SYSTEM.md` §7 |
| D9 | **CLOSED** 19 Dec 2026 (owner) | CI tools as in `docs/TESTING.md` §2, **introduced incrementally** (stage 1: typecheck, lint, unit and contract tests, secret scanning, basic Playwright) | `docs/TESTING.md` §2 |
| D10 | **OPEN** | Charting library (Apache ECharts or Visx); decided when the customer Insights tab is built | `docs/DESIGN_SYSTEM.md` §10 |
| D11 | **OPEN** | Branch protection for `main` and `develop`, merge method, hotfix path | `docs/BRANCHING_STRATEGY.md` §1 |
| D12 | **SUPERSEDED** (OD15) | Was: where historical statistics are computed. Research Lab is removed from the customer app; customer analytics use verified data only and are specified with the Insights tab | `docs/ARCHITECTURE.md` §8 |
| D13 | **CLOSED** 19 Dec 2026 (owner) | Official brand mark is **B, Split D** (sign-in prototype `ccr-73526e46-ds8xb1` commit `c8a4b3a`). Used for the app icon, favicon, headers and brand assets. A, Ring and D, is retired as an unselected alternative. The navy design system is unchanged | `docs/DESIGN_SYSTEM.md` §8, `docs/brand/` |
| D14 | **CLOSED** 19 Dec 2026 (owner) | Look and feel follows the earlier prototype (PR #2, branch `ccr-cd041d01-3m2i62`), ported onto the FE0 foundation, not merged: **dark ("night") is the default theme**, with Light and System still available in Profile (D6 unchanged). Night canvas with soft glows and a dot grid, top-lit cards, a "hud" card with live-colour corner brackets, mono spaced-capital section labels. The approved tabs stay: Discover · My Tickets · Insights · Alerts · Profile, with results in My Tickets and the next-draw card on Discover | `docs/DESIGN_SYSTEM.md` §1, §3, §5 |
| D15 | **CLOSED** 19 Dec 2026 (owner) | Amends D5: **gold (`--highlight`) is used for winning numbers and highlights only**. Never for buttons, statuses or links; buttons stay navy (inverse in dark). Contrast-tested in both themes | `docs/DESIGN_SYSTEM.md` §3 |
| D16 | **CLOSED** 19 Dec 2026 (owner) | **The 6 PM draw stays in the app** as a full draw beside 1 PM and 8 PM. Its status, schedule and results come only from the API: while the backend registry lists it as paused with no schedule, the app shows it as "Paused", with no countdown, invented time or result. Once the backend enables it, the same screens show its countdown and live results without an app change. Live results are integrated later through the API | `docs/API_INTEGRATION.md`, results screens |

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
9. No logo is chosen yet (D13; since decided: Split D).
10. Work proceeds on `feature/fe0-*` branches targeting `develop`.

Implementation rules: no changes to the backend repository; PR #2 is not merged; no authentication, ticket persistence, discovery, retailer backend or payments; no invented schedules, shops, prices or results; owner decisions are the highest authority.
