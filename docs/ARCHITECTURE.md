# Frontend Architecture — Dear Draw V2 UI

Reconciled with the owner decisions of 14 December 2026 and the FE0 approval of 19 December 2026. Where this document and the owner decisions disagree, the owner decisions win.

## 1. Principles

- **One shared application, two experiences.** A single React 19 + TypeScript (strict) + Vite application with one build, one design system, one data layer and one router. Customer and Retailer are two *experiences* inside it, each with its own shell, navigation and lazily loaded route modules. They are not two applications (FE0 approval, item 6). The Admin application is separate and not part of this repository's FE0 scope (product A, J).
- **Mode is navigation, not permission.** Switching between Customer and Retailer changes navigation and working context only. It never changes data ownership or permissions; the server decides capabilities (acceptance criteria, product-wide).
- **Backend is the single source of truth** for results, verification, schedules, capabilities, stock, rewards, subscriptions and retention. The UI renders server state and labels anything that is not authoritative.
- **Fail-safe client.** Missing, malformed or unknown data is shown as unknown, never as verified. With no configured API host the app shows an error state; it never falls back silently to synthetic data.
- **Mobile-first Android performance.** The baseline device is a 360 px wide budget Android phone on a slow network (FE0 approval, item 7). Larger layouts are progressive enhancements. Budgets: `docs/DESIGN_SYSTEM.md` §9.
- **Phased delivery.** Features not approved for the current milestone are not implemented; their seams are documented (§7).

## 2. Tooling (D3, approved 19 December 2026)

| Concern | Choice |
|---|---|
| Runtime / package manager | Node 22 LTS, npm with committed `package-lock.json` |
| Framework | React 19, TypeScript strict (`noUncheckedIndexedAccess`), Vite |
| Routing | React Router (data router), lazy route modules per experience |
| Server state | TanStack Query; interval and focus refetch as the refresh fallback (no realtime contract exists) |
| Styling | CSS custom properties for design tokens + CSS Modules per component; no runtime CSS-in-JS, no utility framework |
| Runtime validation | Zod in `contracts/schemas/` |
| PWA | `vite-plugin-pwa` (Workbox), prompt-to-update, app-shell precache only; enabled only together with the service-worker cache test (`docs/TESTING.md`) |
| Internationalisation | `react-i18next`; every UI string through it; English catalogue in FE0; Hindi and Bengali later |
| Icons | `lucide-react` line icons |

## 3. Layers and folders

```text
contracts/
  openapi-v1.json        vendored public API contract (pinned commit and sha256 in contracts/README.md)
  generated/             openapi-typescript output; never edited by hand
  schemas/               Zod runtime schemas mirroring the contract
mocks/                   synthetic fixtures and their generator; every record MOCK_FIXTURE
src/
  app/                   entry, providers, router, theme and i18n bootstrap
  domain/                UI-level types and pure rules shared by every layer (provenance statuses and
                         precedence, draw-state copy keys); no I/O, no React
  adapters/              ports and their implementations (MockAdapter, HttpAdapter, UnconfiguredAdapter)
  services/              domain-level functions used by features
  features/              one folder per feature. Shells PR: experience (mode switch, branch selector,
                         capability check, data source), preferences, how-results-work, service-status,
                         synthetic-data. Later: results, tickets, discover, insights, alerts, retailer-*
  layouts/               AppShell (shared frame and responsive navigation), CustomerShell, RetailerApp
                         (lazy Retailer shell and routes), RetailerGate (capability check), Page
  pages/                 route composition only
  components/            design-system primitives, status badges, screen-state components
  i18n/                  i18n setup, catalogues, formatters (INR, IST, dates)
  styles/                tokens, base styles, fonts
test/scenarios/          isolated non-mock status scenarios (never shipped)
e2e/                     Playwright tests
```

Dependency direction: `pages → features → services → adapters → contracts`. `layouts` and `components` may be used by `pages` and `features`. Any layer may use `domain/` and `i18n/`; `domain/` imports nothing from `src/`. Rules:

- `src/pages/` maps routes to feature screens, reads params, attaches layouts and boundaries. No data fetching or domain logic.
- `src/features/` owns screens, hooks, view models and local state. **No cross-feature imports**; shared pieces move to `components/`, `services/` or `layouts/`.
- Only `src/adapters/` reads `mocks/` or performs network requests. Only `src/services/` imports adapters.
- Production code never imports `test/scenarios/`.

## 4. Canonical provenance taxonomy

Every result or record the UI displays carries exactly one of six statuses. No status may be added without an approved documentation change.

| Status | Meaning |
| :--- | :--- |
| `OFFICIAL_VERIFIED` | Backend-reported verified result. |
| `PROVISIONAL` | Backend-reported preliminary result, or frontend-derived content (capped here). Shown with the owner-mandated warning "Provisional · Unverified" (OD14). |
| `MOCK_FIXTURE` | Synthetic fixture from `mocks/`; labelled "Mock fixture"; never presented as a real result. |
| `SIMULATION_UNVALIDATED` | Model or simulation output without validation evidence. Reserved; no customer-facing feature produces it (OD15). |
| `QUARANTINED` | Held back because of a discrepancy or validation hold. |
| `UNKNOWN` | Missing, unrecognised or unparseable. **Never treated as verified.** |

### 4.1 Mapping from the public API v1 (D1, closed)

The backend carries provenance in three fields: `draw.state`, `result.verification` and `result.provenance` (version, level, sources). The adapter maps them once:

| Backend | UI status | Shown |
|---|---|---|
| `state = published`, `verification = verified` | `OFFICIAL_VERIFIED` | Numbers, "Verified", provenance |
| `state = published`, `verification = provisional` | `PROVISIONAL` | Numbers, "Provisional · Unverified", provenance |
| `state = under_review` or `withheld` | `QUARANTINED` (draw-level) | **No numbers** (the API sends none); "Being checked". No numbers from any earlier response or cache |
| `state = pending`, `missing`, `cancelled` | no result | State only |
| any unrecognised or invalid value | `UNKNOWN` | Unknown-status indicator, no verified styling |
| anything served by `MockAdapter` | `MOCK_FIXTURE` | "Mock fixture" badge; a secondary note "simulates: Verified / Provisional" so reviewers can see the state flows (FE0 approval, item 4) |

`HttpAdapter` never emits `MOCK_FIXTURE`; a `MOCK_FIXTURE` value arriving over HTTP maps to `UNKNOWN`. `MockAdapter` rejects fixtures that are not marked `MOCK_FIXTURE`.

### 4.2 Rules

- **No client-side verification.** The frontend never computes, infers or declares results or verification. It uses `tiers` as given.
- **Downgrade only.** Frontend logic may lower a status, never raise one, and never assigns `OFFICIAL_VERIFIED`.
- **Precedence (weakest wins)** for anything combining inputs: `UNKNOWN` → `QUARANTINED` → `MOCK_FIXTURE` → `SIMULATION_UNVALIDATED` → `PROVISIONAL` → `OFFICIAL_VERIFIED`. Frontend-derived content is capped at `PROVISIONAL` and labelled "Derived".
- **Version > 1** means corroborated or corrected; it is shown as information, not as an error.
- **Synthetic data is never current.** Mock fixtures are dated at a fixed synthetic "today" (14 December 2026). Data from `MockAdapter` is never labelled "Today", "Yesterday", "Latest", "Live" or "Updated …", and never gets a freshness stamp. Its date is always shown absolute, as "Mock fixture dated …". Only API data may be described relative to the real date in the draw's time zone (`src/domain/drawDay.ts`: `describeDrawDay`, `mayPresentAsCurrent`).
- **Customer acceptance of provisional results (OD14)** is a later ticket feature. It will be stored in the customer's own records, labelled distinctly, and will never change the platform status shown here.

## 5. Experiences and navigation

| Experience | Tabs (approved, product B) | FE0 content |
|---|---|---|
| Customer (default) | Discover · My Tickets · Insights · Alerts · Profile | My Tickets contains the **Results** section (FE0 approval, item 3): latest results, draw pages, history. Profile contains theme, text size and "How results work". Everything else: "not available yet" |
| Retailer | Home · My Shops · Stock · Accounts · Profile | Shell, branch selector (disabled), "not available yet" screens |

- Phones: bottom tab bar. Tablets: navigation rail. Desktop: sidebar. Same routes and permissions at every size.
- `/` opens **Discover**, the customer spec's primary screen. Customer tabs: `/`, `/tickets`, `/insights`, `/alerts`, `/profile`.
- Result deep links: `/results/:definitionId`, `/draws/:drawId` (inside the Customer experience; added by the results PR).
- Retailer routes live under `/retailer/*` and are lazy-loaded: customer-only users never download retailer code. `RetailerGate` checks the session's `retailer` capability **before** importing the Retailer chunk; without it, the customer frame shows "Retailer tools are not available".
- The mode switch (header and Profile) appears only when the session reports the retailer capability. FE0 has no sign-in: production builds use an anonymous session, so the Retailer experience shows "not available". A labelled development/test mock session (`?session=mock-retailer`) grants the capability for review. It works only in development builds and in **review builds** (`npm run build:review`, which sets `VITE_MOCK_SESSION=enabled` via `.env.review`). A production build ignores the parameter, and review builds are never deployed.
- Search is inside Discover, not a tab. No ads in FE0 (OD16 comes with billing).

## 6. PWA caching boundaries

- Precache only static application-shell assets (HTML, JS, CSS, manifest, icons, fonts).
- Never cache: API responses (results included: a draw moving to `under_review` or `withheld` must not show earlier numbers), authenticated responses, private user data, tokens, cookies, auth state.
- The service worker is enabled only in the same PR as the automated service-worker cache test.
- Authentication transport is **OPEN (D7)** and affects these rules once sign-in exists.

## 7. Extension seams (designed, not implemented in FE0)

FE0 approval, item 8: later features must plug in without restructuring. Each future capability is a feature folder, a service and an adapter port, wired through the same layers.

| Future capability | Seam prepared in FE0 | Not done in FE0 |
|---|---|---|
| Sign-in and sessions | `SessionPort` with `capabilities` (`customer`, `retailer`); FE0 implementations: anonymous, and a labelled mock for development and tests | Any sign-in screen, token, cookie, Supabase SDK, `openapi-app-v1.json` |
| Ticket management | `features/tickets` placeholder in My Tickets; screen-state components for pending sync, validation failure, deleted/expired | Ticket entry, scanning, OCR, storage, matching, acceptance |
| Discovery | `features/discover` placeholder; permission-explainer pattern for location | Maps, geolocation, search, retailer data |
| Retailer operations | Retailer shell, branch context slot, `SyncStatusChip` and `FreshnessStamp` components | Boards, stock, accounts, enquiries, devices |
| Notifications | Alerts tab placeholder | Push, preferences |
| Subscriptions and ads | none (entitlements come from the server later) | Plans, prices, payments, ads |

Rules for later work: capabilities and entitlements come from the server; offline actions carry unique ids and explicit Pending Sync / Syncing / Synced / Failed / Conflict states; unsynced edits are never shown as published; providers (maps, push, OTP, payments, calls) stay behind interfaces (OD7).

## 8. Removed from earlier drafts

The Phase 1 documents described a Research Lab, a Cinematic Introduction, a Global Ecosystem module and an Operations interface. Following the owner decisions:

- **Research Lab:** removed from the customer application. Research stays internal (OD15); customer analytics use verified history only, and any customer-facing research needs a separate product decision.
- **Operations interface:** moves to the separate Admin application (product A, J; implementation plan FE8).
- **Cinematic Introduction and Global Ecosystem:** not in the approved product; not planned.
