# API contract (vendored)

`openapi-v1.json` is a byte-for-byte copy of `docs/api/openapi-v1.json` from
`amar0612/dear-draw-v2` at merge commit
`ffd3a58cb0cd2220425972062e434d84bf57b0cf` (PR #4, public read-only API v1).

It is the source of truth for this UI. Types in `src/api/generated/schema.ts`
are generated from it (`npm run api:types`); `npm run api:check` fails if they
drift. Tests validate the mock's responses against its component schemas.

To update: copy the new file from the backend, record the commit here, run
`npm run api:types`, and fix whatever the type checker reports.
