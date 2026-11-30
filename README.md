# Dear Draw V2 UI — Phase 1 Documentation Package

This documentation package covers **Phase 1 (Documentation & Architecture Baseline)** for the independent frontend repository **`amar0612/dear-draw-v2-ui`** (owner: Amarjyoti Sarkar). **This package is for Phase 1 documentation review only and does not constitute authorization to start Phase 2 implementation, modify the backend repository (`amar0612/dear-draw-v2`), alter infrastructure, or deploy to production.** The milestone plan, including the scope of the first implementation milestone, is **OPEN (D0)**.

## 1. Project Overview

Dear Draw V2 UI is an independent frontend application designed with a dark-first fintech and data-intelligence aesthetic. It provides structured interfaces for:

- **Authentication & Onboarding** (including a standalone Cinematic Introduction experience)
- **Main Dashboard** (global overview, recent draws, statistics, notifications, quick navigation)
- **Results Explorer** (historical draws, filtering, prize-tier views, search, provenance indicators)
- **Research Lab** (frequency/number behaviour, Jodi analysis, anchor and bridge theories, carrying and starving dynamics, backtesting, model performance, and validation status)
- **Global Ecosystem** (country/state navigation, lottery directories, user profiles, subscription UI, future commercial modules; internationalization and locale formatting are **OPEN (D8)**)
- **Operations Interface** (strictly read-only prototype for source reliability, draw coverage, quarantine status, and conflict visibility)

## 2. Repository Boundaries & Isolation Rules

This repository is strictly decoupled from the backend codebase and infrastructure:

1. **Frontend-Only Scope:** Work in this repository is limited to frontend architecture, UI/UX, responsive layout, accessibility, component engineering, documentation, and frontend testing.
2. **Backend Protection:** Never modify, commit to, or create branches in `amar0612/dear-draw-v2`. Read-only consumption of the backend team's published OpenAPI specification is permitted solely for contract alignment.
3. **Infrastructure & Database Isolation:** Never alter Supabase, Cloudflare, database schemas, backend authentication configuration, or production infrastructure from this frontend project.
4. **No Direct Backend Data Access:** The frontend never uses the Supabase SDK or direct database connections, and never contains service-role keys, secrets, or backend credentials.
5. **No Unauthorized Automation or Deploys:** No production deployments and no scheduled GitHub Actions workflows without explicit approval.

## 3. Provisional API Status

- **No API endpoints are confirmed or proposed in this package.** No endpoint is confirmed until the Dear Draw V2 backend team publishes its official OpenAPI specification.
- During initial development, application data access uses clearly labelled mock fixtures stored in `mocks/` (the single canonical mock fixture location), served to the application only through `MockAdapter` in `src/adapters/` and services in `src/services/`, and validated against `contracts/`. Tests may also read fixtures directly; no other application code imports them.
- The frontend never invents an API and claims it exists, never computes authoritative lottery results or payouts, and never independently declares official result verification.

## 4. Branching Strategy Summary

- `main`: Approved-release branch for reviewed and verified release commits only (no direct pushes; not an active production deployment branch).
- `develop`: Integration branch for approved feature work.
- `feature/*`: Short-lived branches for individual features, documentation, or fixes.
- `release/*`: Release candidate branches prepared from `develop` prior to merging into `main`.

**Branch protection:** `main` and `develop` are intended to be protected. Protection has not yet been verified as configured on GitHub; until it is, these rules are enforced by process only. Branch protection settings are **OPEN (D11)**.

See `docs/BRANCHING_STRATEGY.md` for complete Git and pull-request rules.

## 5. Phase 1 Documentation Index

- `docs/ARCHITECTURE.md` — Frontend architecture, ownership boundaries, canonical provenance taxonomy and mapping rules, PWA rules, and Research Lab boundaries
- `docs/DESIGN_SYSTEM.md` — Dark-first design direction, typography, tokens, semantic status colors, accessibility, and chart library evaluation
- `docs/API_INTEGRATION.md` — Adapter design, provisional API status, `openapi-typescript` static types, separate Zod runtime validation, and mock-to-live transition
- `docs/TESTING.md` — Test layers and CI gates (including service-worker cache tests, secret scanning, and API boundary tests)
- `docs/INTEGRATION_CHECKLIST.md` — Readiness checklist prior to backend integration and Phase 2+ work
- `docs/BRANCHING_STRATEGY.md` — Git workflow, branch protection, PR standards, and repository isolation rules
- `docs/OPEN_DECISIONS.md` — Register of unresolved decisions (D0–D12), each marked **OPEN** until approved
