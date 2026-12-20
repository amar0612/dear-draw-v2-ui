# Design System — Dear Draw V2 UI

Reconciled with product requirement H ("Visual and interaction system", approved) and the FE0 decisions of 19 December 2026 (D4, D5, D6). The earlier "dark-first, gold accent" direction is superseded.

## 1. Direction

Adaptive hybrid visual direction: intelligent, trustworthy, precise, quietly premium (product H). Everyday screens stay clear and calm; richer motion is reserved for meaningful events such as a result being published.

- **Themes (D6, closed):** System, Light and Dark, consistent across Customer and Retailer modes. System follows `prefers-color-scheme`. The choice is stored on the device only.
- **Colour roles (product H):** midnight navy anchor; teal/cyan for live information; amber for pending and attention; green for success; red for errors and discrepancies; neutral surfaces.
- **Density:** comfortable by default on phones; tables and dense lists only where the data needs them, and they collapse to cards below 600 px.

## 2. Typography (D4, approved)

| Role | Font | Notes |
|---|---|---|
| UI text and headings, Latin | Plus Jakarta Sans | Variable weight (D19) |
| Hindi | Noto Sans Devanagari | Loaded only when Devanagari text appears (`unicode-range`) |
| Bengali | Noto Sans Bengali | Same, for Bengali |
| Ticket identifiers, draw numbers, figures | IBM Plex Mono (400–700) | Never reformatted or translated; the rupee sign falls back to Plus Jakarta Sans |

- Fonts are self-hosted from `@fontsource` packages; no third-party font CDN.
- Latin and Latin Extended of Plus Jakarta Sans and Latin of IBM Plex Mono are precached, with `font-display: swap`. Latin Extended (about 20 KB) carries the ₹ sign, so amounts never download an Indic font. Devanagari and Bengali load only when that text appears.
- `font-variant-numeric: tabular-nums` on every number: results, amounts, counts, times.
- The type scale is rem-based so the text-size setting (100 / 115 / 130 %) scales the whole interface.

## 3. Colour tokens (D5, approved)

Values below are the FE0 starting point. Every text/background pair is checked by an automated contrast test in both themes (WCAG 2.1 AA: 4.5:1 for text, 3:1 for large text and UI boundaries); the test is the authority if a value changes.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--surface-canvas` | `#f5f7fb` | `#070d1f` | Page background (dark is the midnight navy anchor) |
| `--surface-panel` | `#ffffff` | `#0e1730` | Cards, lists |
| `--surface-elevated` | `#eef2f8` | `#16213f` | Sheets, dialogs, active rows |
| `--border-subtle` | `#d5dce6` | `#26324f` | Hairlines |
| `--text-primary` | `#0b1530` | `#e8edf7` | Main text |
| `--text-secondary` | `#3b4762` | `#b0bacd` | Supporting text |
| `--text-muted` | `#556079` | `#8f9ab0` | Captions, disabled |
| `--action-primary` | `#0b1e4a` | `#e8edf7` | Primary button fill (navy; inverse in dark) |
| `--action-on-primary` | `#ffffff` | `#0b1530` | Text on primary buttons |
| `--info-live` | `#006b78` | `#4fd1db` | Live information (always with a live icon and label) |
| `--status-verified` | `#17663f` | `#4cd894` | Verified, success, healthy |
| `--status-warning` | `#8a4b00` | `#f5b34a` | Provisional, mock fixture, pending, attention |
| `--status-quarantined` | `#a0153e` | `#f47a96` | Quarantined, being checked, conflict |
| `--status-error` | `#b3261e` | `#ff8a7a` | System and request errors |
| `--status-unknown` | `#4f5a70` | `#a7b1c4` | Unknown status only |

Rules:

- **Gold** is not used. It is not an interface colour, so it can never be confused with amber (`--status-warning`), and the chosen brand mark (§8) is single-colour.
- **Status colours never mark actions.** Primary actions use `--action-primary`; secondary and tertiary actions are outlined and text buttons.
- **Meaning never relies on colour alone:** every status has its own icon and text label.
- `--status-unknown` is reserved for `UNKNOWN`. `--status-quarantined` and `--status-error` are separate tokens with different hues.

## 4. Status presentation

| Status | Colour | Icon (`lucide-react`) | Label |
|---|---|---|---|
| `OFFICIAL_VERIFIED` | `--status-verified` | `ShieldCheck` | "Verified" |
| `PROVISIONAL` | `--status-warning` | `TriangleAlert` | "Provisional · Unverified" |
| `MOCK_FIXTURE` | `--status-warning` | `FlaskConical` | "Mock fixture" |
| `SIMULATION_UNVALIDATED` | `--status-warning` | `Sigma` | "Unvalidated simulation" |
| `QUARANTINED` | `--status-quarantined` | `SearchCheck` | "Being checked" |
| `UNKNOWN` | `--status-unknown` | `CircleHelp` | "Unknown status" |

Draw states without numbers: `pending` "Awaiting result" (`Hourglass`, `--info-live`), `missing` "Missing" (`FileQuestion`, `--status-error`), `cancelled` "Cancelled" (`Ban`, `--text-muted`). Non-provenance states (healthy, conflict, error, offline, stale, pending sync, synced, failed) use icons distinct from all of the above. No two statuses share an icon or a label.

## 5. Components (FE0)

- **Primitives:** Button (primary, secondary, tertiary), IconButton, Card, Segmented control, Banner, Badge, Skeleton. List, responsive Table, Tabs, Sheet/Dialog with focus trap and Toast are built in the PR that first needs them, to the same rules.
- **Domain badges:** ProvenanceBadge, DrawStateBadge, VerificationLevel, FreshnessStamp, SyncStatusChip (the last two are built for later features and are not shown with invented data).
- **Screen-state components** for the application screen-state contract: loading, populated, empty, offline/cached, stale, pending sync, permission denied, validation failure, server failure with retry, restricted/read-only, deleted/expired.
- **Layouts (shells PR):** one `AppShell` frame for both experiences.
  - **Navigation:** a bottom tab bar under 600 px, a 5.5 rem rail from 600 px, and a 15 rem sidebar from 1024 px. Items and routes are the same at every size. Tab targets are at least 48 px. The active tab is marked by weight and an indicator bar as well as colour, and by `aria-current`.
  - **Also in the frame:** a skip link, mode switch, disabled branch selector, the Synthetic data banner, mock-session label and service-status notice.
  - **Segmented controls** wrap instead of overflowing at very large text.
- A development-only gallery route shows every component in both themes. It is excluded from production builds.

## 6. Motion

Functional motion (150–250 ms) by default; richer motion only for meaningful events. Every animation has a `prefers-reduced-motion: reduce` path and respects the in-app reduced-motion setting. No looping decorative animation on low-end devices.

## 7. Accessibility and locale

- WCAG 2.1 AA contrast; full keyboard use; visible focus rings; logical focus order; focus traps in dialogs and sheets.
- Landmarks (`header`, `nav`, `main`), real buttons and links, table headers, `aria-live` regions for status changes and loading.
- Touch targets at least 44 × 44 px.
- Adjustable text size; reduced motion; screen-reader labels for icon-only controls.
- Indian number and currency formatting (`en-IN`, ₹); times shown in the draw's time zone with an explicit label (IST).
- Official lottery names and ticket identifiers are shown exactly as supplied, in every language.

## 8. Brand mark (D13, decided 19 December 2026)

The official Dear Draw mark is **Split D**: a solid D split into two offset halves (source: sign-in prototype `ccr-73526e46-ds8xb1`, commit `c8a4b3a`). The alternative "Ring and D" is retired and not used anywhere.

- **In the interface** the mark is single-colour and takes the current text colour (`--text-primary`): navy on Light, near-white on Dark. It is never recoloured with status colours.
- **App icon and favicon:** the mark in white on a midnight-navy tile (`#0b1530`, the Light theme's `--text-primary`), so the icon belongs to the navy palette. The source prototype used a black tile; navy is a choice the owner can reverse. The geometry is unchanged. Files: `public/favicon.svg` and `public/icons/` (192, 512, maskable 512 with the mark inside the safe zone, and a 180 px Apple touch icon), rendered by `scripts/brand/render-icons.mjs`. The component is `src/components/BrandMark.tsx`.
- **Clear space:** at least a quarter of the mark's width on every side. Minimum size 16 px.
- **Motion:** none by default. Any future intro animation must have a reduced-motion path.
- The comparison that led to the decision is kept in `docs/brand/` for the record.

## 9. Mobile and performance budgets

Baseline: 360 × 640 px viewport, budget Android phone, slow network (FE0 approval, item 7).

- Layouts are designed at 360 px first; nothing may scroll horizontally at 360 px except deliberate data tables.
- Initial JavaScript for the Customer experience: target ≤ 170 KB gzipped. Retailer code, the development gallery and later heavy features (maps, OCR) are separate lazy chunks.
- Fonts: one Latin variable font file on first load; Indic fonts only on demand.
- No images on the critical path except the small brand mark and icons.
- Slow networks: skeletons instead of spinners for content; requests time out and show a retry state; cached data is always labelled as cached.
- Budgets become CI gates incrementally (`docs/TESTING.md` §2).
- **Measured after the shells PR:** initial JS is 145 KB gzipped. The biggest parts are React DOM, React Router (data router), i18next, TanStack Query and Zod (`zod/mini`); the Retailer chunk is 1.4 KB. React Router's declarative mode would bring this to about 132 KB, but D3 chose the data router, so it is unchanged unless the owner decides otherwise.

## 10. Charts

The charting library (**OPEN, D10**) is decided when the Insights tab (customer ticket P&L) is built. FE0 has no charts.
