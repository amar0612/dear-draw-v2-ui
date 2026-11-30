# Git Branching & Workflow Strategy — Dear Draw V2 UI

## 1. Branch Model

- **`main`**: Protected approved-release branch containing only reviewed and verified release commits. **Direct pushes to `main` are prohibited, and `main` is not an active production deployment branch—production deployment remains unauthorized.**
- **`develop`**: Main integration branch for completed and reviewed frontend work awaiting release staging.
- **`feature/*`**: Task- or feature-specific branches cut from `develop` (e.g., `feature/phase1-docs`, `feature/results-explorer-filters`).
- **`release/*`**: Release-candidate branches cut from `develop` (e.g., `release/v0.1.0`) for final verification before merging into `main` (and back-merging any release fixes into `develop`).

## 2. Pull Request & Review Requirements

- All changes to `develop` and `main` must go through a Pull Request (PR).
- PRs should be focused, scoped to a single phase or feature, and include relevant documentation and test updates.
- Required automated checks (type-checking, tests, secret scanning, service-worker cache tests, and API boundary tests) must pass before merging.

## 3. Strict Isolation & Operational Guardrails

- **Repository Boundary:** Only `amar0612/dear-draw-v2-ui` may be modified. Never touch `amar0612/dear-draw-v2`.
- **No Infrastructure, Auth, or Production Deployment Changes:** Never modify Supabase, Cloudflare, database schemas, auth settings, or production environments, and do not deploy to production.
- **No Unapproved Automation:** Do not add scheduled GitHub Actions workflows (`on: schedule`) without explicit approval.