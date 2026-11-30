# API Integration Strategy — Dear Draw V2 UI

## 1. Provisional Status of Proposed Endpoints

All API endpoints, request parameters, and response shapes described in this document are **provisional**. No endpoint is confirmed or finalized until the Dear Draw V2 backend team publishes its official OpenAPI specification.

- Do not treat proposed endpoints as implemented backend routes.
- Do not invent endpoints and claim they exist.

## 2. Adapter & Service Architecture

All external data access is isolated behind a layered boundary where `src/pages/` handles route composition, feature screens and hooks in `src/features/` call `src/services/`, `src/services/` calls `src/adapters/`, and adapters validate against `contracts/` and separate Zod schemas:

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
contracts/ (generated types + separate Zod schemas)
```

- **Services:** `src/services/` expose clean domain functions called by feature screens and hooks.
- **Adapters:** `src/adapters/` implement contract interfaces (`MockAdapter` during initial development; `HttpAdapter` when backend endpoints are ready) and validate payloads against `contracts/` and separate Zod schemas.
- **No Direct Supabase/DB Access:** Frontend code never imports Supabase SDKs, queries databases directly, or holds service-role keys or backend secrets.

## 3. OpenAPI Types vs. Separate Zod Runtime Validation

- **openapi-typescript (Static Types Only):** Generates TypeScript interfaces/types from the backend's OpenAPI specification into `contracts/`. It does not generate runtime validation code.
- **Zod Runtime Schemas (Separate Boundary Validation):** Runtime schemas defined separately in `contracts/` validate data at adapter boundaries before it reaches application state.
  - If a payload or provenance value is malformed, missing, or unrecognized, the boundary validator handles it safely—mapping unknown provenance to `UNKNOWN` rather than silently treating it as `OFFICIAL_VERIFIED`.

## 4. Mock-to-Live Transition Plan

- **Receive Official OpenAPI Spec:** Obtain the versioned OpenAPI specification from the backend team (`amar0612/dear-draw-v2`).
- **Regenerate Static Types:** Run `openapi-typescript` into `contracts/`.
- **Align Zod Schemas & Fixtures:** Update Zod schemas in `contracts/` and mock fixtures in `mocks/` to match the official contract while keeping every mock fixture explicitly tagged as `MOCK_FIXTURE`.
- **Implement & Verify HttpAdapter:** Wire `HttpAdapter` in `src/adapters/` against agreed endpoints and test error, empty, loading, and provenance states.
- **Controlled Cutover:** Switch adapter configuration per environment via explicit configuration flags while retaining `MockAdapter` for offline/unit/test workflows.