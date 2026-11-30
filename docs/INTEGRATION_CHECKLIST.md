# Backend & Phase Integration Checklist — Dear Draw V2 UI

Use this checklist to verify readiness before integrating live backend APIs or advancing beyond Phase 1.

## 1. Phase 1 & Repository Isolation Gate

- [ ] All work is confined strictly to `amar0612/dear-draw-v2-ui`.
- [ ] Zero modifications were made to `amar0612/dear-draw-v2`, databases, Supabase policies, auth configuration, or production infrastructure.
- [ ] No production deployments and no scheduled GitHub Actions workflows were created.
- [ ] No Phase 2+ application code or dependencies were introduced during Phase 1.

## 2. Backend Contract & Schema Readiness

- [ ] Official, versioned OpenAPI specification published by the backend team.
- [ ] Provisional endpoint assumptions in `docs/API_INTEGRATION.md` reconciled against the official OpenAPI spec.
- [ ] TypeScript types regenerated via `openapi-typescript` into `contracts/`.
- [ ] Separate Zod runtime schemas in `contracts/` updated and tested against valid, invalid, and edge-case payloads.

## 3. Provenance, Verification & Mock Safety

- [ ] Canonical provenance statuses (`OFFICIAL_VERIFIED`, `PROVISIONAL`, `MOCK_FIXTURE`, `SIMULATION_UNVALIDATED`, `QUARANTINED`, `UNKNOWN`) enforced consistently.
- [ ] `UNKNOWN`, missing, or unrecognized provenance values never map to verified status.
- [ ] Frontend never independently calculates or declares official result verification; only backend-supplied verification status is displayed.
- [ ] Every mock fixture explicitly carries `MOCK_FIXTURE` / simulated provenance and is never presented as an official result.

## 4. Module & Security Boundaries

- [ ] `src/pages/` remains limited to route composition; `src/features/` owns feature views, hooks, and state with zero cross-feature imports; shared primitives live in `src/components/`; shells live in `src/layouts/`.
- [ ] PWA service worker caches only static application shell assets; authenticated responses, private user data, session data, and Operations data are never cached.
- [ ] Research Lab clearly distinguishes historical descriptive statistics, exploratory hypotheses, unvalidated simulations, and independently validated models, with no implied guaranteed prediction without prospective evidence.
- [ ] Operations interface remains strictly read-only (no source approvals, retries, registry edits, result promotions, or conflict-resolution controls).
- [ ] Zero Supabase SDK/database access, service-role keys, or backend secrets present in the frontend repository.
- [ ] Secret scanning, service-worker cache tests, and API boundary tests pass in CI.