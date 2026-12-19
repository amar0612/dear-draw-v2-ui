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
