# API Integration Strategy — Dear Draw V2 UI

## 1. Provisional API Status

**No API endpoints, request parameters, or response shapes are proposed in this document.** No endpoint is confirmed until the Dear Draw V2 backend team publishes its official OpenAPI specification. Any endpoint added to this document before then must be explicitly marked provisional.

- Do not treat any endpoint as an implemented backend route unless it appears in the official OpenAPI specification.
- Do not invent endpoints and claim they exist.
- **Backend repository access:** Read-only consumption of the backend team's published OpenAPI specification is permitted solely for contract alignment. Never modify, commit to, or create branches in `amar0612/dear-draw-v2`.

## 2. Adapter & Service Architecture

All external data access is isolated behind a layered boundary where `src/pages/` handles route composition, feature screens and hooks in `src/features/` call `src/services/`, `src/services/` calls `src/adapters/`, and adapters validate against `contracts/`:

```text
src/pages/ (route composition)
      │
      ▼
src/features/ (feature screens & hooks)
      │
      ▼
src/services/
      │
      ▼
src/adapters/ ──► MockAdapter (fixtures in mocks/)
      │         └──► HttpAdapter (future live API client)
      ▼
contracts/
  ├── generated/  (openapi-typescript static types)
  └── schemas/    (separate Zod runtime schemas)
```

- **Services:** `src/services/` expose clean domain functions called by feature screens and hooks.
- **Adapters:** `src/adapters/` implement contract interfaces (`MockAdapter` during initial development; `HttpAdapter` when backend endpoints are ready) and validate payloads against the Zod schemas in `contracts/schemas/`.
- **Mock Fixtures:** `mocks/` is the single canonical mock fixture location, consumed only by `MockAdapter` and tests; every record in it carries `MOCK_FIXTURE`.
- **No Direct Supabase/DB Access:** Frontend code never imports Supabase SDKs, queries databases directly, or holds service-role keys or backend secrets.

## 3. OpenAPI Types vs. Separate Zod Runtime Validation

- **openapi-typescript (Static Types Only):** Generates TypeScript types from the backend's OpenAPI specification into `contracts/generated/`. It does not generate runtime validation code, and generated files are never edited by hand.
- **Zod Runtime Schemas (Separate Boundary Validation):** Hand-written runtime schemas in `contracts/schemas/` validate data at adapter boundaries before it reaches application state.
  - If a payload or provenance value is malformed, missing, or unrecognized, the boundary validator handles it safely—mapping unknown provenance to `UNKNOWN` rather than silently treating it as `OFFICIAL_VERIFIED`.
  - `HttpAdapter` maps a received `MOCK_FIXTURE` value to `UNKNOWN`, and `MockAdapter` rejects any `mocks/` record whose status is not `MOCK_FIXTURE`. The full status assignment rules are in `docs/ARCHITECTURE.md` §4.
- **Before an official OpenAPI specification exists:** `contracts/generated/` is empty. The source of truth for interim types is **OPEN (D2)**; the proposed option is to derive interim types from the Zod schemas in `contracts/schemas/`.

## 4. Mock-to-Live Transition Plan

- **Receive Official OpenAPI Specification:** Obtain the versioned OpenAPI specification published by the backend team (read-only; see §1).
- **Regenerate Static Types:** Run `openapi-typescript` into `contracts/generated/`.
- **Align Zod Schemas & Fixtures:** Update Zod schemas in `contracts/schemas/` and mock fixtures in `mocks/` to match the official specification while keeping every mock fixture explicitly tagged with the `MOCK_FIXTURE` provenance status.
- **Implement & Verify HttpAdapter:** Wire `HttpAdapter` in `src/adapters/` against endpoints confirmed in the official specification and test error, empty, loading, and provenance states. The authentication transport is **OPEN (D7)**.
- **Controlled Cutover:** Switch adapter configuration per environment via explicit configuration flags while retaining `MockAdapter` for offline/unit/test workflows.
