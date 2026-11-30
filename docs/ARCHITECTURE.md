# Frontend Architecture — Dear Draw V2 UI

## 1. Architectural Principles

Dear Draw V2 UI is designed as an independent, contract-driven client application built on **React**, **TypeScript (strict mode)**, and **Vite**, with Progressive Web App (PWA) support. Remaining tooling choices (router, data fetching, styling, PWA plugin, package manager, Node version) are **OPEN (D3)**.

- **Backend as Single Source of Truth:** The backend (`amar0612/dear-draw-v2`) owns business rules, lottery draw authority, authentication, authorization/RBAC, and cryptographic verification results.
- **Fail-Safe Client Posture:** The frontend renders server-provided state and clearly labels simulated, provisional, unvalidated, or quarantined data.
- **Phased Execution:** Implementation proceeds strictly by approved phases without skipping ahead or bundling unapproved modules.

## 2. Layered Architecture

1. **Contracts & Runtime Schemas (`contracts/`):**
   - Static TypeScript types generated from the backend OpenAPI specification (`openapi-typescript`) live in `contracts/generated/`. Files in this directory are generated output and are never edited by hand.
   - Separate, hand-written runtime validation schemas built with **Zod** live in `contracts/schemas/` and validate data at adapter boundaries.
2. **Mock Fixtures (`mocks/`):**
   - `mocks/` is the single canonical location for mock fixtures. Every record in it carries `MOCK_FIXTURE` (§4). Fixtures are consumed only by `MockAdapter` and by tests; no other application code imports them directly.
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

| Status | Meaning |
| :--- | :--- |
| `OFFICIAL_VERIFIED` | Backend-supplied official record or backend-computed result with backend-reported verification status. |
| `PROVISIONAL` | Not final and not authoritative: subject to change and never presented as an official result. Covers exactly three cases: (a) backend-supplied preliminary or unfinalized data; (b) frontend-derived content whose admitted inputs are all `OFFICIAL_VERIFIED` or `PROVISIONAL`; (c) model outputs with backend-reported validation evidence, where no weaker status applies under the mapping rules below. |
| `MOCK_FIXTURE` | Record from `mocks/` used for development and testing; visibly labelled as simulated and non-official. |
| `SIMULATION_UNVALIDATED` | Output of a simulation, backtest, or model without backend-reported validation evidence. |
| `QUARANTINED` | Record held back or flagged in ingestion/operations due to discrepancy, conflict, or validation hold. |
| `UNKNOWN` | Missing, unrecognized, or unparseable provenance status. **Never treated as verified.** |

The backend field name and wire values that carry provenance, and the attribute that carries model validation evidence, are **OPEN (D1)**.

### Status Assignment

| Status | Backend may supply | Frontend boundary logic (`src/adapters/`) | Frontend derivation logic (`src/services/`, `src/features/`) |
| :--- | :--- | :--- | :--- |
| `OFFICIAL_VERIFIED` | Yes | Passes through backend value only | **Never assigns** |
| `PROVISIONAL` | Yes | Assigns for validated model outputs (case c), only where no weaker status applies | Assigns for derived content (case b) |
| `MOCK_FIXTURE` | No; if received via `HttpAdapter`, mapped to `UNKNOWN` | `MockAdapter` passes through the value in `mocks/` records only | Never assigns |
| `SIMULATION_UNVALIDATED` | Yes | Assigns for model/simulation outputs lacking validation evidence | Propagates only, via precedence |
| `QUARANTINED` | Yes | Passes through backend value only | Propagates only, in audit views |
| `UNKNOWN` | Treated as `UNKNOWN` if sent | Assigns for missing, unrecognized, or unparseable values | Propagates only, via precedence |

- **Downgrade only:** Frontend logic may lower a status but never raise one, and never assigns `OFFICIAL_VERIFIED`.
- **Mock isolation:** `MockAdapter` rejects any `mocks/` record whose status is not `MOCK_FIXTURE`. `HttpAdapter` never emits `MOCK_FIXTURE`.

### Verification & Mock-Data Safety Rules

- **No Client-Side Official Verification:** The frontend must never independently calculate or declare official result verification. It only renders backend-supplied verification status and metadata.
- **Explicit Mock Identification:** Every record in `mocks/` carries `MOCK_FIXTURE` and no other status, and the UI must never present mock or simulated results as official lottery results. Presentation of other statuses is tested only through isolated test scenarios (`docs/TESTING.md` §1.1).
- **Fail-Closed Unknown Handling:** Any `UNKNOWN` or unrecognized status defaults to non-verified treatment and surfaces a clear status indicator.

### Quarantine Handling

- **Ordinary views** (Dashboard, Results Explorer, Research Lab) exclude `QUARANTINED` records by default: they are not presented as results, not shown in ordinary record lists, and not admitted into statistics or derived content. Each affected view visibly discloses that quarantined records are excluded.
- **Audit views** are the views of the Operations interface and any view explicitly designated as an audit view by an approved documentation change. In audit views:
  - Quarantined records are shown individually with the `QUARANTINED` status.
  - Any aggregate that includes quarantined records carries `QUARANTINED` by precedence.
  - The view is strictly read-only: no approval, promotion, retry, or conflict-resolution controls.
  - The view is entered explicitly and is never a default view; access is governed by backend authorization, not decided by the frontend.
  - Audit data is Operations data and is never cached (§5).

### Provenance Mapping for Derived Content

These rules map derived content onto the six existing statuses; they do not add statuses.

- **Precedence (weakest wins):** Content combining admitted inputs with different statuses carries the first status present in this order: `UNKNOWN` → `QUARANTINED` → `MOCK_FIXTURE` → `SIMULATION_UNVALIDATED` → `PROVISIONAL` → `OFFICIAL_VERIFIED`.
- **Frontend-derived content cap:** Content computed by the frontend takes the precedence result of its admitted inputs; if that result is `OFFICIAL_VERIFIED`, it is capped at `PROVISIONAL` and labelled "Derived". Frontend-derived content therefore never carries `OFFICIAL_VERIFIED`.
- **Historical descriptive statistics:** A backend-computed statistic carries its backend-supplied status, which may be `OFFICIAL_VERIFIED`. A frontend-computed statistic follows the frontend-derived content cap. Where statistics are computed is **OPEN (D12)**.
- **Exploratory hypotheses** follow the same rules as the data they display, are always labelled as exploratory, and never raise a status.
- **Model and simulation outputs never carry `OFFICIAL_VERIFIED`.** A model output carries the weakest, by precedence, of: its backend-supplied status; the provenance of its inputs, where reported; and its validation ceiling (`PROVISIONAL` with backend-reported validation evidence, `SIMULATION_UNVALIDATED` without). Validation evidence can qualify an output for `PROVISIONAL` but never elevates input provenance; for example, a validated model run on `MOCK_FIXTURE` inputs carries `MOCK_FIXTURE`. Validation evidence is displayed separately from the provenance status and is never itself a status. Until **D1** is resolved, every model output carries `SIMULATION_UNVALIDATED` or a weaker applicable status.

## 5. PWA Caching Boundaries

- **Initial Precache Scope:** Initial PWA caching is restricted strictly to **static application shell assets** (such as the app shell HTML, compiled JS/CSS bundles, manifest, and static icons/assets).
- **Strict Non-Caching Rules:** The service worker must **never** cache:
  - Authenticated API responses
  - Private user data or profile/account details
  - Session tokens, cookies, or auth state
  - Operations data (`/operations` or pipeline/quarantine/conflict payloads)
- The authentication transport (cookie or bearer token), which affects these rules and `HttpAdapter`, is **OPEN (D7)**.

## 6. Research Lab Analytical Boundaries

Research Lab views must explicitly separate four categories of analytical content (provenance mapping for each is defined in §4):

1. **Historical Descriptive Statistics:** Summarizing past observed draw data (e.g., historical counts, gaps, distributions) without claiming future certainty.
2. **Exploratory Hypotheses:** Conceptual or pattern explorations (e.g., Jodi analysis, anchor and bridge theories, carrying and starving number analysis) framed as exploratory ideas to test, not proven laws.
3. **Unvalidated Simulations:** Historical backtests or exploratory models lacking independent or prospective statistical validation; clearly tagged as `SIMULATION_UNVALIDATED`.
4. **Independently Validated Models:** Models with backend-reported validation evidence; their outputs may qualify for `PROVISIONAL` but never rise above the weakest applicable input status, and the evidence is displayed separately from provenance (§4).

**Epistemic Guardrail:** The UI must never imply guaranteed lottery prediction or a proven statistical advantage without prospective statistical evidence.
