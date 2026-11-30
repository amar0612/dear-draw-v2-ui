# Frontend Architecture — Dear Draw V2 UI

## 1. Architectural Principles

Dear Draw V2 UI is designed as an independent, contract-driven client application built on **React**, **TypeScript (strict mode)**, and **Vite**, with Progressive Web App (PWA) support.

- **Backend as Single Source of Truth:** The backend (`amar0612/dear-draw-v2`) owns business rules, lottery draw authority, authentication, authorization/RBAC, and cryptographic verification results.
- **Fail-Safe Client Posture:** The frontend renders server-provided state and clearly labels simulated, provisional, unvalidated, or quarantined data.
- **Phased Execution:** Implementation proceeds strictly by approved phases without skipping ahead or bundling unapproved modules.

## 2. Layered Architecture

1. **Contracts & Runtime Schemas (`contracts/`):**
   - Static TypeScript types generated from backend OpenAPI specifications (`openapi-typescript`) live in `contracts/`.
   - Separate runtime validation schemas built with **Zod** live in `contracts/` to validate data at adapter boundaries.
2. **Adapters (`src/adapters/`):**
   - Implement uniform adapter interfaces for both mock data (`MockAdapter`) and future live HTTP communication (`HttpAdapter`).
   - Normalize or reject malformed data safely without elevating unverified records.
3. **Services (`src/services/`):**
   - Provide domain-level service methods consumed by hooks and views, decoupling UI components from transport or fixture details.
4. **Hooks & State (`src/features/`):**
   - Manage query lifecycle (`loading`, `empty`, `error`, `success`), URL/filter state, and local UI state within each feature.
   - Never decide authentication or authorization client-side.
5. **Layouts, Pages & Components (`src/layouts/`, `src/pages/`, `src/components/`, `src/features/`):**
   - Compose screens, enforce responsive and accessible behavior, and render data with explicit provenance indicators.

## 3. Route vs. Feature Ownership

To prevent duplicate ownership and tangled dependencies:

- **`src/pages/` (Route Composition Only):**
  - Maps routes to feature screens, reads route/query parameters, attaches layouts and error/async boundaries, and passes props/params into feature components or hooks.
  - Must **not** contain raw data-fetching logic, complex domain calculations, or large multi-step domain state machines.
- **`src/features/` (Feature Ownership):**
  - Owns feature-specific components, hooks, view models, and local feature state for each module (`auth`, `cinematic-intro`, `dashboard`, `explorer`, `research-lab`, `ecosystem`, `operations`).
  - **No cross-feature imports:** One feature must never import internal components, hooks, or state directly from another feature. Shared primitives live in `src/components/`; layout shells live in `src/layouts/`; shared contracts live in `contracts/`.

## 4. Canonical Provenance Taxonomy

Every data record, feed, chart dataset, or result displayed in the UI must carry one of six canonical provenance statuses:

| Status | Meaning & UI Treatment |
| :--- | :--- |
| `OFFICIAL_VERIFIED` | Backend-supplied official record with backend-reported verification status. Never claimed verified by frontend logic alone. |
| `PROVISIONAL` | Preliminary or unfinalized data; clearly marked as provisional and subject to change. |
| `MOCK_FIXTURE` | Local mock/fixture data used for development and testing; visibly labelled as simulated/non-official. |
| `SIMULATION_UNVALIDATED` | Output of a simulation or backtest without independent/prospective statistical validation. |
| `QUARANTINED` | Record held back or flagged in ingestion/operations due to discrepancy, conflict, or validation hold. |
| `UNKNOWN` | Missing, unrecognized, or unparseable provenance status. **Never treated as verified.** |

### Verification & Mock-Data Safety Rules

- **No Client-Side Official Verification:** The frontend must never independently calculate or declare official result verification. It only renders backend-supplied verification status and metadata.
- **Explicit Mock Identification:** Every mock fixture must explicitly carry `MOCK_FIXTURE` and simulated provenance metadata, and the UI must never present mock or simulated results as official lottery results.
- **Fail-Closed Unknown Handling:** Any `UNKNOWN` or unrecognized status defaults to non-verified treatment and surfaces a clear status indicator.

## 5. PWA Caching Boundaries

- **Initial Precache Scope:** Initial PWA caching is restricted strictly to **static application shell assets** (such as the app shell HTML, compiled JS/CSS bundles, manifest, and static icons/assets).
- **Strict Non-Caching Rules:** The service worker must **never** cache:
  - Authenticated API responses
  - Private user data or profile/account details
  - Session tokens, cookies, or auth state
  - Operations data (`/operations` or pipeline/quarantine/conflict payloads)

## 6. Research Lab Analytical Boundaries

Research Lab views must explicitly separate four categories of analytical content:

1. **Historical Descriptive Statistics:** Summarizing past observed draw data (e.g., historical counts, gaps, distributions) without claiming future certainty.
2. **Exploratory Hypotheses:** Conceptual or pattern explorations (e.g., Jodi analysis, anchor and bridge theories, carrying and starving number analysis) framed as exploratory ideas to test, not proven laws.
3. **Unvalidated Simulations:** Historical backtests or exploratory models lacking independent or prospective statistical validation; clearly tagged as `SIMULATION_UNVALIDATED`.
4. **Independently Validated Models:** Models backed by explicit validation status and evidence from the backend.

**Epistemic Guardrail:** The UI must never imply guaranteed lottery prediction or a proven statistical advantage without prospective statistical evidence.