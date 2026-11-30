# Frontend Architecture — Dear Draw V2 UI

## 1. Architectural Principles

Dear Draw V2 UI is designed as an independent, contract-driven client application built on **React**, **TypeScript (strict mode)**, and **Vite**, with Progressive Web App (PWA) support. Remaining tooling choices (router, data fetching, styling, PWA plugin, package manager, Node version) are **OPEN (M3)**.

- **Backend as Single Source of Truth:** The backend (`amar0612/dear-draw-v2`) owns business rules, lottery draw authority, authentication, authorization/RBAC, and cryptographic verification results.
- **Fail-Safe Client Posture:** The frontend renders server-provided state and clearly labels simulated, provisional, unvalidated, or quarantined data.
- **Phased Execution:** Implementation proceeds strictly by approved phases without skipping ahead or bundling unapproved modules.

## 2. Layered Architecture

1. **Contracts & Runtime Schemas (`contracts/`):**
   - Static TypeScript types generated from the backend OpenAPI specification (`openapi-typescript`) live in `contracts/generated/`. Files in this directory are generated output and are never edited by hand.
   - Separate, hand-written runtime validation schemas built with **Zod** live in `contracts/schemas/` and validate data at adapter boundaries.
2. **Mock Fixtures (`mocks/`):**
   - `mocks/` is the single canonical location for mock fixtures. Fixtures are consumed only by `MockAdapter` and by tests; no other layer imports them directly.
3. **Adapters (`src/adapters/`):**
   - Implement uniform adapter interfaces for both mock data (`MockAdapter`) and future live HTTP communication (`HttpAdapter`).
   - Normalize or reject malformed data safely without elevating unverified records.
4. **Services (`src/services/`):**
   - Provide domain-level service methods consumed by feature hooks, decoupling UI components from transport or fixture details.
5. **Features (`src/features/`):**
   - Own feature screens, feature-specific components, hooks, view models, and local feature state (see §3).
   - Manage query lifecycle (`loading`, `empty`, `error`, `success`), URL/filter state, and local UI state within each feature.
   - Never decide authentication or authorization client-side.
6. **Pages, Layouts & Shared Components (`src/pages/`, `src/layouts/`, `src/components/`):**
   - `src/pages/` composes routes, `src/layouts/` provides layout shells, and `src/components/` provides shared primitives (including provenance badges). Together they enforce responsive and accessible behavior and render data with explicit provenance indicators.

## 3. Route vs. Feature Ownership

To prevent duplicate ownership and tangled dependencies:

- **`src/pages/` (Route Composition Only):**
  - Maps routes to feature screens, reads route/query parameters, attaches layouts and error/async boundaries, and passes props/params into feature components or hooks.
  - Must **not** contain raw data-fetching logic, complex domain calculations, or large multi-step domain state machines.
- **`src/features/` (Feature Ownership):**
  - Owns feature-specific components, hooks, view models, and local feature state for each module (`auth`, `cinematic-intro`, `dashboard`, `explorer`, `research-lab`, `ecosystem`, `operations`).
  - **No cross-feature imports:** One feature must never import internal components, hooks, or state directly from another feature. Shared primitives live in `src/components/`; layout shells live in `src/layouts/`; shared contracts live in `contracts/`.

## 4. Canonical Provenance Taxonomy

Every data record, feed, chart dataset, or result displayed in the UI must carry exactly one of six canonical provenance statuses. No additional statuses may be introduced without an approved documentation change.

| Status | Assigned by | Meaning & UI Treatment |
| :--- | :--- | :--- |
| `OFFICIAL_VERIFIED` | Backend only | Backend-supplied official record with backend-reported verification status. Never assigned or inferred by frontend logic. |
| `PROVISIONAL` | Backend | Preliminary or unfinalized data; clearly marked as provisional and subject to change. |
| `MOCK_FIXTURE` | Mock fixtures in `mocks/` only | Local mock fixture data used for development and testing; visibly labelled as simulated and non-official. `HttpAdapter` never emits this status. |
| `SIMULATION_UNVALIDATED` | Backend | Output of a simulation or backtest without independent/prospective statistical validation. |
| `QUARANTINED` | Backend | Record held back or flagged in ingestion/operations due to discrepancy, conflict, or validation hold. |
| `UNKNOWN` | Frontend boundary validator | Missing, unrecognized, or unparseable provenance status. **Never treated as verified.** |

The backend field name and wire values that carry provenance are **OPEN (M1)**.

### Verification & Mock-Data Safety Rules

- **No Client-Side Official Verification:** The frontend must never independently calculate or declare official result verification. It only renders backend-supplied verification status and metadata.
- **Explicit Mock Identification:** Every mock fixture must carry the `MOCK_FIXTURE` provenance status, and the UI must never present mock or simulated results as official lottery results.
- **Fail-Closed Unknown Handling:** Any `UNKNOWN` or unrecognized status defaults to non-verified treatment and surfaces a clear status indicator.

### Provenance Mapping for Derived Research Lab Content

These rules map derived content onto the six existing statuses; they do not add statuses.

- **Precedence (weakest wins):** When content combines inputs with different statuses, it carries the first status present in this order: `UNKNOWN` → `QUARANTINED` → `MOCK_FIXTURE` → `SIMULATION_UNVALIDATED` → `PROVISIONAL` → `OFFICIAL_VERIFIED`.
- **Historical descriptive statistics** (counts, gaps, distributions) carry the precedence result of their input records. A statistic derived only from `OFFICIAL_VERIFIED` records may display `OFFICIAL_VERIFIED` to describe its inputs, but must be labelled as a derived statistic and is never presented as an official result. Whether statistics are computed by the backend or client-side is **OPEN (M12)**.
- **Exploratory hypotheses** carry the precedence result of the data they display and are always labelled as exploratory; displaying them never elevates their status.
- **Model and simulation outputs never carry `OFFICIAL_VERIFIED`.** Without backend-supplied validation evidence, they carry `SIMULATION_UNVALIDATED`.
- **Independently validated models:** Validation is a separate, backend-supplied attribute displayed alongside the output; it is not a provenance status. Outputs of models with backend-reported validation evidence carry `PROVISIONAL`. The backend field for validation evidence is **OPEN (M1)**; until it exists, all model outputs carry `SIMULATION_UNVALIDATED`.

## 5. PWA Caching Boundaries

- **Initial Precache Scope:** Initial PWA caching is restricted strictly to **static application shell assets** (such as the app shell HTML, compiled JS/CSS bundles, manifest, and static icons/assets).
- **Strict Non-Caching Rules:** The service worker must **never** cache:
  - Authenticated API responses
  - Private user data or profile/account details
  - Session tokens, cookies, or auth state
  - Operations data (`/operations` or pipeline/quarantine/conflict payloads)
- The authentication transport (cookie or bearer token), which affects these rules and `HttpAdapter`, is **OPEN (M7)**.

## 6. Research Lab Analytical Boundaries

Research Lab views must explicitly separate four categories of analytical content (provenance mapping for each is defined in §4):

1. **Historical Descriptive Statistics:** Summarizing past observed draw data (e.g., historical counts, gaps, distributions) without claiming future certainty.
2. **Exploratory Hypotheses:** Conceptual or pattern explorations (e.g., Jodi analysis, anchor and bridge theories, carrying and starving number analysis) framed as exploratory ideas to test, not proven laws.
3. **Unvalidated Simulations:** Historical backtests or exploratory models lacking independent or prospective statistical validation; clearly tagged as `SIMULATION_UNVALIDATED`.
4. **Independently Validated Models:** Models backed by explicit validation status and evidence from the backend.

**Epistemic Guardrail:** The UI must never imply guaranteed lottery prediction or a proven statistical advantage without prospective statistical evidence.
