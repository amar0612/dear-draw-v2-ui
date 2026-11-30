# Backend & Phase Integration Checklist — Dear Draw V2 UI

Use this checklist to verify readiness before integrating live backend APIs or advancing beyond Phase 1.

## 1. Phase 1 & Repository Isolation Gate

- [ ] All work is confined strictly to `amar0612/dear-draw-v2-ui`.
- [ ] Zero modifications were made to `amar0612/dear-draw-v2`, databases, Supabase policies, auth configuration, or production infrastructure.
- [ ] No production deployments and no scheduled GitHub Actions workflows were created.
- [ ] No Phase 2+ application code or dependencies were introduced during Phase 1.
- [ ] Every decision in `docs/OPEN_DECISIONS.md` required by the target milestone is resolved; all others remain explicitly marked **OPEN**.

## 2. Backend Contract & Schema Readiness

- [ ] Official, versioned OpenAPI specification published by the backend team.
- [ ] Any provisional endpoint assumptions reconciled against the official OpenAPI specification (none are proposed in `docs/API_INTEGRATION.md` as of Phase 1).
- [ ] TypeScript types regenerated via `openapi-typescript` into `contracts/generated/`.
- [ ] Separate Zod runtime schemas in `contracts/schemas/` updated and tested against valid, invalid, and edge-case payloads.

## 3. Provenance, Verification & Mock Safety

- [ ] Canonical provenance statuses (`OFFICIAL_VERIFIED`, `PROVISIONAL`, `MOCK_FIXTURE`, `SIMULATION_UNVALIDATED`, `QUARANTINED`, `UNKNOWN`) enforced consistently, with no additional statuses.
- [ ] `UNKNOWN`, missing, or unrecognized provenance values never map to verified status.
- [ ] Status assignment follows the table in `docs/ARCHITECTURE.md` §4: frontend logic only lowers statuses and never assigns `OFFICIAL_VERIFIED`, including for frontend-computed statistics.
- [ ] Derived content follows the provenance mapping rules in `docs/ARCHITECTURE.md` §4.
- [ ] Model validation evidence never elevates input provenance and is displayed separately from the provenance status.
- [ ] `QUARANTINED` records are excluded from ordinary record lists, statistics, and derived content by default, with the exclusion visibly disclosed; they appear only in explicitly entered, read-only, backend-authorized Operations audit views.
- [ ] Frontend never independently calculates or declares official result verification; only backend-supplied verification status is displayed.
- [ ] Every record in `mocks/` carries `MOCK_FIXTURE` and no other status, and is never presented as an official result; other status presentations are tested only through isolated test scenarios (`docs/TESTING.md` §1.1), which are never imported by production application code or included in production bundles.

## 4. Module & Security Boundaries

- [ ] `src/pages/` remains limited to route composition; `src/features/` owns feature views, hooks, and state with zero cross-feature imports; shared primitives live in `src/components/`; shells live in `src/layouts/`.
- [ ] PWA service worker caches only static application shell assets; authenticated responses, private user data, session data, and Operations data are never cached.
- [ ] Research Lab clearly distinguishes historical descriptive statistics, exploratory hypotheses, unvalidated simulations, and independently validated models, with no implied guaranteed prediction without prospective evidence.
- [ ] Operations interface remains strictly read-only (no source approvals, retries, registry edits, result promotions, or conflict-resolution controls).
- [ ] Zero Supabase SDK/database access, service-role keys, or backend secrets present in the frontend repository.
- [ ] All five required CI gates in `docs/TESTING.md` §2 pass, including secret scanning, service-worker cache tests, and API boundary tests.
