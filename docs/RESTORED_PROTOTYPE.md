# Restored prototype (D17)

On 19 December 2026 the owner chose to bring back the earlier prototype's design **exactly, with all its screens**, in place of the FE0 app.

## What this branch contains

- The application, configuration, tests, `contract/`, `workers/push/`, `public/`, `scripts/`, `README.md` and `docs/screenshots/` are copied **unchanged** from branch `ccr-cd041d01-3m2i62` at commit `1230020` (the head of PR #2). PR #2 itself is not merged.
- CI runs the prototype's own checks (API types, typecheck, lint, unit tests, build) plus the gitleaks full-history secret scan kept from FE0 (`.gitleaks.toml`).
- The other files in `docs/` describe the FE0 foundation (architecture, design system, plan, API integration, testing). They are kept as the record of that work, but they no longer describe the code on this branch.

## What is synthetic

Every result, shop, map position, stock level, price, zone pass, call and seller action in the prototype is generated in the browser and labelled as synthetic or demo data (see `README.md`). Nothing connects to a real API, account, payment or calling service. `VITE_DATA_MODE` stays `mock`; no public API host is approved.

## What was set aside (still in `develop` history)

The FE0 contract layer and Zod validation, the fail-closed verification mapping, the Customer and Retailer shells, the FE0 design system and token contrast tests, and the Playwright suite. Earlier decisions that this restore overrides for now: D5 and D15 (gold use), D13's app-icon colour rules, D14 (night look on FE0) and D16 (6 PM status from the API; the prototype shows its own 6 PM handling).

## Before any real deployment

- `docs/INTEGRATION_CHECKLIST.md` §5 deployment safeguards still apply.
- The push worker in `workers/push/` is code only; it is not deployed and needs its own review before it is.
- The Premium demo's map uses OpenFreeMap tiles over the network unless the offline pack (`scripts/build-map-pack.mjs`) is built locally.
