# Testing Strategy and CI Gates — Dear Draw V2 UI

D9 approved 19 December 2026, with the owner's instruction to **introduce CI gates incrementally**: start with the essential gates, add stricter coverage and device testing as the project matures.

## 1. Test layers

1. **Unit tests (Vitest):** adapters, services, Zod boundary validation, provenance mapping (fail-closed `UNKNOWN`, downgrade-only, `MOCK_FIXTURE` from HTTP → `UNKNOWN`, `MockAdapter` rejecting non-mock fixtures, derived content never `OFFICIAL_VERIFIED`), formatters (INR, IST), utilities.
2. **Contract tests:** the vendored contract's hash; every mock response valid against the OpenAPI component schemas (Ajv) and the Zod schemas; generated types up to date.
3. **Component tests (Vitest + React Testing Library):** every screen state, status badges (icon, label, colour token), shells and navigation, keyboard use.
4. **End-to-end tests (Playwright):** core journeys at a 360 × 640 phone viewport first, then tablet and desktop.

### 1.1 Status presentation scenarios

Fixtures in `mocks/` always carry `MOCK_FIXTURE`. The other statuses are tested with isolated scenarios in `test/scenarios/`: payloads built inside the test suite and passed through the real adapters and components. Scenarios are never stored in `mocks/`, never imported by production code and never shipped.

## 2. CI gates, introduced in stages

All gates run on pull requests and on pushes to `develop` and `main`. Actions are pinned by commit SHA; the workflow has `contents: read` only and does not persist checkout credentials. No scheduled workflows. No deployments.

| Gate | Stage 1 (scaffold, now) | Stage 2 (when the relevant code lands) | Stage 3 (maturity) |
|---|---|---|---|
| Type checking | `tsc -b` strict | — | — |
| Lint | ESLint (typescript-eslint strict, react-hooks, jsx-a11y), zero warnings; layer import rules (`no-restricted-imports`) | Full layer rules with dependency-cruiser | — |
| Unit and contract tests | Vitest | Contract tests run in `npm test` since the contracts PR; `npm run api:check` fails CI if the generated types are stale | Coverage thresholds (≥ 90 % lines on `contracts/`, `src/adapters/`, `src/services/`) |
| Secret scanning | gitleaks on the repository history and the built `dist/`, plus a deny-list check (Supabase SDK, `service_role`, `sb_secret_`, JWT-shaped strings) | — | — |
| End-to-end | Playwright, Chromium, 360 × 640 viewport, smoke journeys. From the shells PR: every route of both shells (banner, landmarks, no overflow, 200 % text), plus spot checks of the rail at 768 px and the sidebar at 1280 px. It runs against the production build and the review build (`docs/DEVELOPMENT.md`) | Journeys for results and shells; axe accessibility scans | Tablet and desktop viewports, CPU and network throttling profiles, real-device runs |
| Service-worker cache test | — (no service worker yet) | Required in the same PR that enables the PWA | — |
| Bundle budget | Reported only | Enforced (`docs/DESIGN_SYSTEM.md` §9) | Per-route budgets |

## 3. Workflow constraints

- A gate is added to CI in the same PR that introduces what it checks.
- A failing gate is fixed, never skipped or quarantined to get green.
- Test data never contains real lottery results, real ticket numbers, personal data or secrets.
