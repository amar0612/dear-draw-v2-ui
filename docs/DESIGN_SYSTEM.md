# Design System — Dear Draw V2 UI

Reconciled with product requirement H ("Visual and interaction system", approved) and the FE0 decisions of 19 December 2026 (D4, D5, D6), as amended the same day by D14 (night look, dark by default) and D15 (gold for winning numbers and highlights only).

## 1. Direction

Adaptive hybrid visual direction: intelligent, trustworthy, precise, quietly premium (product H). Everyday screens stay clear and calm; richer motion is reserved for meaningful events such as a result being published.

- **Themes (D6, D14):** System, Light and Dark, consistent across Customer and Retailer modes. **Dark ("night") is the default** (D14): `index.html` paints dark before the app loads, and Profile offers Light and System. System follows `prefers-color-scheme`. The choice is stored on the device only, and the browser's `theme-color` follows the canvas.
- **Night style (D14):** ported from the earlier prototype's look. Canvas with two soft glows (live cyan, faint gold) and a 24 px dot grid; top-lit cards; a `hud` card variant with live-colour corner brackets for featured content; mono spaced-capital section labels (`.eyebrow`); large mono winning numbers (`Numeral`). Static gradients only: no fixed backgrounds, blur or looping animation, for low-end phones.
- **Colour roles (product H):** midnight navy anchor; teal/cyan for live information; amber for pending and attention; green for success; red for errors and discrepancies; neutral surfaces.
- **Density:** comfortable by default on phones; tables and dense lists only where the data needs them, and they collapse to cards below 600 px.

## 2. Typography (D4, approved)

| Role | Font | Notes |
|---|---|---|
| UI text, Latin | Noto Sans | Variable weight |
| Hindi | Noto Sans Devanagari | Same family metrics; loaded only when Devanagari text appears (`unicode-range`) |
| Bengali | Noto Sans Bengali | Same, for Bengali |
| Ticket identifiers, draw numbers | JetBrains Mono | Never reformatted or translated |

- Fonts are self-hosted from `@fontsource` packages; no third-party font CDN.
- Only the basic Latin, Devanagari and Bengali subsets ship, with `font-display: swap`. The Latin-Extended subset (168 KB) is left out, and the ₹ and ₨ signs are drawn by the device's system font. Otherwise one ₹ on an English screen would download a 100 KB+ Indic font.
- `font-variant-numeric: tabular-nums` on every number: results, amounts, counts, times.
- The type scale is rem-based so the text-size setting (100 / 115 / 130 %) scales the whole interface.

## 3. Colour tokens (D5, approved)

Values below are the FE0 starting point. Every text/background pair is checked by an automated contrast test in both themes (WCAG 2.1 AA: 4.5:1 for text, 3:1 for large text and UI boundaries); the test is the authority if a value changes.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--surface-canvas` | `#f5f7fb` | `#070b14` | Page background (dark is the midnight navy anchor) |
| `--surface-panel` | `#ffffff` | `#0d1424` | Cards, lists |
| `--surface-elevated` | `#eef2f8` | `#172238` | Sheets, dialogs, active rows, card top-light |
| `--border-subtle` | `#d5dce6` | `#1f2b44` | Hairlines |
| `--text-primary` | `#0b1530` | `#e9eef7` | Main text |
| `--text-secondary` | `#3b4762` | `#a9b4c8` | Supporting text |
| `--text-muted` | `#556079` | `#8f9ab0` | Captions, disabled |
| `--action-primary` | `#0b1e4a` | `#e9eef7` | Primary button fill (navy; inverse in dark) |
| `--action-on-primary` | `#ffffff` | `#0b1530` | Text on primary buttons |
| `--info-live` | `#006b78` | `#62d3e6` | Live information (always with a live icon and label); section labels; hud brackets |
| `--highlight` | `#7a5710` | `#e3c27a` | Gold: winning numbers and highlights only (D15) |
| `--status-verified` | `#17663f` | `#5fd7a5` | Verified, success, healthy |
| `--status-warning` | `#8a4b00` | `#f5b34a` | Provisional, mock fixture, pending, attention |
| `--status-quarantined` | `#a0153e` | `#f47a96` | Quarantined, being checked, conflict |
| `--status-error` | `#b3261e` | `#ff8a7a` | System and request errors |
| `--status-unknown` | `#4f5a70` | `#a7b1c4` | Unknown status only |

Rules:

- **Gold (`--highlight`, D15)** marks winning numbers and highlights only. It never marks a button, link or status, and it is a different hue from amber (`--status-warning`), so a highlight never reads as a warning; the provenance badge beside a number always carries its status. The brand mark (§8) stays single-colour. A test checks that no other token shares the gold value.
- **Non-colour theme values** (`--glow-*`, `--grid-dot`, `--shadow-1`) are decorative and are defined per theme; no text sits on them alone.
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

- **Primitives:** Button (primary, secondary, tertiary), IconButton, Card (`panel` default and `hud` variants), Numeral (winning numbers, shown exactly as supplied), the `.eyebrow` section label, Segmented control, Banner, Badge, Skeleton. List, responsive Table, Tabs, Sheet/Dialog with focus trap and Toast are built in the PR that first needs them, to the same rules.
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
