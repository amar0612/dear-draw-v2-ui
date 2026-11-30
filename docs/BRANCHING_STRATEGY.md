# Git Branching & Workflow Strategy — Dear Draw V2 UI

## 1. Branch Model

- **`main`**: Approved-release branch containing only reviewed and verified release commits. **Direct pushes to `main` are prohibited, and `main` is not an active production deployment branch—production deployment remains unauthorized.**
- **`develop`**: Main integration branch for completed and reviewed frontend work awaiting release staging.
- **`feature/*`**: Task- or feature-specific branches cut from `develop` (e.g., `feature/phase1-docs`, `feature/results-explorer-filters`).
- **`release/*`**: Release-candidate branches cut from `develop` (e.g., `release/v0.1.0`) for final verification before merging into `main` (and back-merging any release fixes into `develop`).

**Branch protection:** `main` and `develop` are intended to be protected. Protection has not yet been verified as configured on GitHub; until it is, these rules are enforced by process only. The branch protection settings, PR merge method, and hotfix path are **OPEN (M11)**.

## 2. Pull Request & Review Requirements

- All changes to `develop` and `main` must go through a Pull Request (PR).
- PRs should be focused, scoped to a single phase or feature, and include relevant documentation and test updates.
- All five required CI gates defined in `docs/TESTING.md` §2 (type-checking and linting; unit, component, and E2E tests; service-worker cache tests; secret scanning; API boundary tests) must pass before merging, once CI is configured.

## 3. Strict Isolation & Operational Guardrails

- **Repository Boundary:** Only `amar0612/dear-draw-v2-ui` may be modified. Never modify, commit to, or create branches in `amar0612/dear-draw-v2`; read-only consumption of its published OpenAPI specification is permitted (see `docs/API_INTEGRATION.md` §1).
- **No Infrastructure, Auth, or Production Deployment Changes:** Never modify Supabase, Cloudflare, database schemas, auth settings, or production environments, and do not deploy to production.
- **No Unapproved Automation:** Do not add scheduled GitHub Actions workflows (`on: schedule`) without explicit approval.
