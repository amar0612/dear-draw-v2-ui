# Testing Strategy & CI Gates — Dear Draw V2 UI

## 1. Testing Layers

1. **Unit Tests (Vitest):**
   - Test adapters in `src/adapters/`, services in `src/services/`, Zod schema boundary validation in `contracts/schemas/`, provenance normalization (including fail-closed `UNKNOWN` handling and the derived-content precedence rules in `docs/ARCHITECTURE.md` §4), and utility functions.
2. **Component & Accessibility Tests (Vitest + React Testing Library):**
   - Verify `loading`, `empty`, `error`, and populated states across `src/features/`, `src/pages/`, `src/components/`, and `src/layouts/`.
   - Verify provenance badges (color token, icon, and label per `docs/DESIGN_SYSTEM.md` §4), read-only Operations interface constraints, Research Lab epistemic labels, and keyboard/ARIA accessibility.
3. **End-to-End & Visual/Responsive Tests (Playwright):**
   - Test core user journeys, navigation, filtering, responsive layouts, and reduced-motion/accessibility behavior.

## 2. Required CI Quality & Security Gates

Pull requests to `develop` and `main` must pass automated checks covering the following five gates. This is the canonical list referenced by `docs/BRANCHING_STRATEGY.md`. The specific tools for linting, secret scanning, API boundary enforcement, service-worker cache tests, and coverage thresholds are **OPEN (M9)**.

1. **Type-Checking & Linting:** Strict TypeScript type-checking (`tsc --noEmit`) and code linting.
2. **Unit, Component & E2E Test Suites:** Automated execution of Vitest and Playwright checks.
3. **Service-Worker Cache Tests:** Automated verification that initial PWA caching covers only static application shell assets and does not cache authenticated API responses, private user data, session information, or Operations data.
4. **Secret Scanning:** Automated scans across source code, tests, and build outputs to detect Supabase keys, service-role keys, tokens, or backend secrets. Scanning reduces, but does not eliminate, the risk of committed secrets.
5. **API Boundary Tests:** Automated checks verifying that:
   - Network and mock data access occurs only through `src/services/` and `src/adapters/`.
   - Malformed or unknown statuses map safely to `UNKNOWN` and never to `OFFICIAL_VERIFIED`.
   - No direct Supabase SDK usage or backend secret references appear in frontend code.

## 3. Workflow Constraints

- Automated CI runs on pull requests and pushes as configured, without creating **scheduled GitHub Actions workflows** unless explicitly approved.
- No CI workflow exists yet; these gates are requirements for future phases, not current guarantees.
