# API Integration — Dear Draw V2 UI

## 1. Contracts in use

| Contract | Status in this repository |
|---|---|
| Public results API v1 (`docs/api/openapi-v1.json` in `amar0612/dear-draw-v2`) | **In use (FE0).** Vendored byte-for-byte as `contracts/openapi-v1.json`; the backend commit and the file's SHA-256 are recorded in `contracts/README.md`, and a test checks the hash. Read-only, unauthenticated: `GET /v1/health`, `/v1/draw-definitions`, `/v1/results/latest`, `/v1/results`, `/v1/draws/{drawId}` |
| Authenticated customer API (`docs/api/openapi-app-v1.json`, backend PR #14, not merged) | **Not used in FE0.** Sign-in is out of scope until the owner approves it and the backend contract is merged |

Rules:

- Never invent an endpoint, parameter or field. Anything not in a vendored contract does not exist for the UI.
- Never modify the backend repository; update the vendored copy only by copying the published file and recording the new commit and hash.
- The backend integration rules (`docs/api/FRONTEND_INTEGRATION.md` in the backend repository) apply in full, in particular: show `verification` on every result; show numbers only for `published` draws with a result; never show numbers for `under_review` or `withheld` draws, including from a cache; treat cursors as opaque; handle 400, 404, 500 and 503; show times in the draw's time zone.

## 2. Layering

```text
src/pages → src/features → src/services → src/adapters ──► MockAdapter        (mocks/, synthetic)
                                                       ├──► HttpAdapter        (configured API host)
                                                       └──► UnconfiguredAdapter (API mode, no host: always fails)
                                          contracts/generated (types) + contracts/schemas (Zod)
```

- **Ports** (`src/adapters/ports.ts`) describe what services need: a `ResultsPort` with one method per v1 operation (contracts PR), and later a `SessionPort` (shells PR).
- **Adapters** validate every payload with Zod at the boundary, then map provenance as defined in `docs/ARCHITECTURE.md` §4.1. A payload that fails validation is an error, not a partial success.
- **Services** expose domain functions (latest results, history pages, draw detail, definitions, health) and are the only callers of adapters.
- **Features** use services through TanStack Query hooks.

## 3. Types and runtime validation (D2, closed)

- `contracts/generated/schema.ts` is generated from `contracts/openapi-v1.json` with `openapi-typescript` (`npm run api:types`). It is never edited by hand. CI fails if it is out of date (`npm run api:check`).
- `contracts/schemas/` holds hand-written Zod schemas for the same shapes. Tests check that every mock response validates against both the OpenAPI component schemas (Ajv) and the Zod schemas, and that the Zod-inferred types are assignable to the generated types, so the two cannot drift apart.

## 4. Data modes

| `VITE_DATA_MODE` | Behaviour |
|---|---|
| unset or `mock` (default) | `MockAdapter`. A "Synthetic data" banner is shown on every page and every result carries `MOCK_FIXTURE` |
| `api` with `VITE_API_BASE_URL` | `HttpAdapter` against that host |
| `api` without a valid host | `UnconfiguredAdapter`: every call fails and the UI shows the service-unavailable state. **Never** falls back to mock data |

No API host is approved yet (backend `PUBLIC_API.md` §7). CORS origins for a staging UI must be agreed with the backend owner before `api` mode is used anywhere but a developer machine.

## 5. Mock fixtures

- Generated deterministically from a seeded generator in `mocks/`; source names are fictional ("Mock … (synthetic)").
- **Mirror the backend registry's real state, never improve on it.** `nl-dear-1pm` and `nl-dear-8pm` follow their registered schedules; `nl-dear-6pm` is `paused` with `schedule: null`, as the backend seed has it. No schedule, result or source is invented to make a screen look complete.
- Cover every contract state: all six draw states, both verification values, corrected results (version > 1), pagination, empty lists, and each documented error.
- Scenarios (`?mock=empty|unavailable|error|slow`) exist for development and tests only.

## 6. Caching

- TanStack Query keeps results in memory only. Results are refetched on an interval and on focus (the refresh fallback; there is no realtime contract).
- When a draw's state leaves `published`, any cached numbers for it are discarded.
- The service worker never caches API responses (`docs/ARCHITECTURE.md` §6).

## 7. Mock-to-live transition

1. The backend owner approves a host and CORS origin for the target environment.
2. Re-vendor the contract if it changed; regenerate types; update Zod schemas and fixtures; fix what the type checker reports.
3. Run the HTTP adapter tests against recorded contract-valid responses and every error status.
4. Enable `api` mode per environment by configuration. `MockAdapter` stays for development and tests.
5. Authentication transport (**OPEN, D7**) is decided only when authenticated contracts are adopted.
