# Vendored API contracts

| File | What it is |
|---|---|
| `openapi-v1.json` | The public results API v1, copied byte for byte from the backend. **Never edit it.** |
| `generated/schema.ts` | TypeScript types generated from `openapi-v1.json` by `openapi-typescript` (`npm run api:types`). **Never edit it.** `npm run api:check` (part of `npm run verify` and CI) fails if it is out of date. |
| `schemas/v1.ts` | Hand-written Zod schemas for the same shapes, used to validate every payload at the adapter boundary. Tests prove they match the contract (`test/contract/`). |

## Source of `openapi-v1.json`

| Field | Value |
|---|---|
| Repository | `amar0612/dear-draw-v2` (read only from this repository) |
| Path | `docs/api/openapi-v1.json` |
| Backend `main` when copied | `cb8ed61e27e485467fa966bd1d49553466c70668` |
| Last commit that changed the file | `77b2986100362b51a0ec2d5ad7117ab252161a34` |
| `info.version` | `1.0.0` |
| SHA-256 | `06ce167e47aeed544f2d89cd3dcdc5c033cd6af58501e7f22b0fc88a428c5ebb` |
| Copied | 19 December 2026 |

`scripts/contract-vendored.test.ts` checks the hash above against the file.

The authenticated customer API (`openapi-app-v1.json`, backend PR #14) is **not** vendored: sign-in is out of scope for FE0.

## Updating

1. Copy the published file from the backend unchanged. Never change the backend repository from here.
2. Record the new commit and SHA-256 above.
3. `npm run api:types`, then update `schemas/v1.ts`, the mock fixtures (`mocks/`) and the adapters until `npm run verify` passes.
