# Dear Draw V2 UI

Frontend for Dear Draw V2 (owner: Amarjyoti Sarkar). One shared React/TypeScript application with two experiences, **Customer** and **Retailer**, built mobile-first for Android phones. The Admin application is a separate application and is not in this milestone.

**Authority.** The product owner's decisions are the highest authority. They are recorded in the backend repository (`amar0612/dear-draw-v2`) under `docs/product/OWNER_DECISIONS_2026-12-14.md` and the product package in `docs/product/`, and take precedence over anything in this repository that disagrees. The frontend implementation plan is §6.4 of `docs/audits/2026-12-14-implementation-plan.md` in the same repository. This repository only reads those documents; it never changes the backend repository.

## 1. Current milestone: FE0

FE0 rebuilds the results-browsing app on `develop` from reviewed parts of prototype PR #2, adds the design system and the Customer and Retailer application shells, and runs against the existing public results contract (`/v1`) with clearly labelled mock data. Scope, sequence and exit criteria: [`docs/FE0_PLAN.md`](docs/FE0_PLAN.md). The PR #2 salvage list: [`docs/PR2_SALVAGE.md`](docs/PR2_SALVAGE.md).

FE0 does **not** implement sign-in, sessions, ticket entry or storage, discovery, maps or location, retailer operations, notifications, advertising or payments. Their places in the navigation exist as clearly marked "not available yet" screens, and the architecture leaves seams for them (`docs/ARCHITECTURE.md` §7).

## 2. Repository boundaries and isolation rules

1. **Frontend-only scope:** frontend architecture, UI/UX, responsive layout, accessibility, component engineering, documentation and frontend testing.
2. **Backend protection:** never modify, commit to, or create branches in `amar0612/dear-draw-v2`. Read-only use of its published OpenAPI documents is permitted for contract alignment.
3. **Infrastructure and database isolation:** never alter Supabase, Cloudflare, database schemas, backend authentication configuration or production infrastructure from this project.
4. **No direct backend data access:** no Supabase SDK, no direct database connections, no service-role keys, secrets or backend credentials.
5. **No unauthorised automation or deploys:** no production deployments and no scheduled GitHub Actions workflows without explicit approval.
6. **No invented data:** no invented draw schedules, results, shops, stock, prices, plans or reward rates. Mock data is synthetic, labelled, and mirrors the backend registry's actual state.

## 3. Data access

The only backend contract this UI consumes in FE0 is the public, read-only results API v1 (`contracts/openapi-v1.json`, vendored from the backend's `docs/api/openapi-v1.json`). The API has no public host yet, so the app runs on synthetic fixtures served through `MockAdapter`; an `HttpAdapter` exists for when a host is approved and fails closed when none is configured. See `docs/API_INTEGRATION.md`.

## 4. Branching

`main` (approved releases only), `develop` (integration), `feature/*` (one reviewable change each), `release/*`. FE0 work is on `feature/fe0-*` branches, each a pull request into `develop`. Prototype PR #2 is not merged. See `docs/BRANCHING_STRATEGY.md`.

## 5. Documentation index

- `docs/FE0_PLAN.md`: FE0 scope, PR sequence, exit criteria
- `docs/PR2_SALVAGE.md`: keep / refactor / discard list for prototype PR #2
- `docs/ARCHITECTURE.md`: one shared app, two experiences; layers; provenance mapping; PWA rules; extension seams
- `docs/DESIGN_SYSTEM.md`: tokens, themes, typography, icons, components, accessibility, performance budgets
- `docs/API_INTEGRATION.md`: contract pinning, adapters, Zod validation, mock-to-live transition
- `docs/TESTING.md`: test layers and incremental CI gates
- `docs/INTEGRATION_CHECKLIST.md`: readiness checklist
- `docs/BRANCHING_STRATEGY.md`: Git workflow and isolation rules
- `docs/OPEN_DECISIONS.md`: decision register (D0–D13)
