# Development

Requires Node.js 22 (`.nvmrc`) and npm.

```bash
npm ci
npm run dev          # local development server
npm run verify       # typecheck, lint, unit tests, build, deny-list check, bundle report
npm run e2e          # Playwright (needs `npm run build` first; installs: npx playwright install chromium)
```

| Script | What it does |
|---|---|
| `typecheck` | `tsc -b` in strict mode over the app (`tsconfig.app.json`) and tooling (`tsconfig.node.json`) |
| `lint` | ESLint with typescript-eslint strict, react-hooks, jsx-a11y and the stage 1 layer rules; zero warnings allowed |
| `test` | Vitest (jsdom) for `src/**/*.test.ts(x)`, `test/**` and the tooling tests in `scripts/` |
| `e2e` | Playwright, Chromium, 360 × 640 phone viewport, against `vite preview` of the production build |
| `secrets:denylist` | Fails on Supabase secret keys, service-role references, the Supabase SDK, JWT-shaped tokens, PostgreSQL URLs with passwords or private keys in source, tests, config or `dist/` |
| `bundle:report` | Gzipped size of every JS and CSS asset and of the initial JS (target 170 KB; reported, not enforced, in stage 1) |

CI (`.github/workflows/ci.yml`) runs the same steps on every pull request and on pushes to `develop` and `main`, plus a gitleaks scan of the full history. CI stages and what each adds: `docs/TESTING.md` §2.

## Layer rules enforced by lint (stage 1)

- Nothing imports the Supabase SDK or a database driver.
- Only `src/services/` imports `src/adapters/`; only `src/adapters/` imports `mocks/`.
- `src/pages/` imports neither services nor adapters.
- Production code never imports `test/scenarios/`.

Cross-feature imports and the full dependency graph are checked by dependency-cruiser from stage 2.

## Design system gallery

`npm run dev`, then open `/_gallery`: every token, badge, button and screen state in the current theme, with the theme, text-size and motion preferences. The gallery exists only in development builds (`import.meta.env.DEV`); an end-to-end test checks it is absent from production.

## API contract and mock data

- `npm run api:types` regenerates `contracts/generated/schema.ts` after the contract is re-vendored (`contracts/README.md`). `npm run api:check` (part of `npm run verify`) fails if it is stale.
- Data mode comes from `VITE_DATA_MODE` and `VITE_API_BASE_URL` (`.env.example`). The default is mock. `api` without a valid https host fails closed: there is no data at all, never mock data.
- Mock scenarios: `default`, `empty`, `unavailable`, `error`, `slow`. They are read from `?mock=` once the shells use the services.
- Fixtures are synthetic and anchored at a fixed mock "today" (14 December 2026). Never edit them to look more complete than the backend registry: the 6 PM draw stays paused with no schedule.

## Shells, review builds and the mock session

- `npm run dev` serves both experiences. Add `?session=mock-retailer` to get the labelled mock retailer session, which the tab remembers. Add `?mock=empty|unavailable|error|slow` for data scenarios.
- `npm run build` is the production build: it ignores `?session=`.
- `npm run build:review` writes `dist-review/` with `VITE_MOCK_SESSION=enabled` (`.env.review`), so reviewers and end-to-end tests can open the Retailer shell. **Never deploy a review build.** `npm run preview:review` serves it on port 4174.
- `npm run e2e` needs both builds. It tests the production build on 4173 and the review build on 4174.
