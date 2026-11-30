# Design System — Dear Draw V2 UI

## 1. Design Direction

Dear Draw V2 UI adopts a **dark-first global fintech and data-intelligence aesthetic**—calm, high-precision, legible under low or bright ambient light, and free of generic admin-template clutter.

- **Primary Mode:** Dark interface by default (`--surface-canvas` / `--surface-panel`), designed for extended analytical sessions and high-density numerical tables/charts. Whether a light mode is in scope is **OPEN (D6)**.
- **Layout Hierarchy:** Clear visual separation between navigation shell (`src/layouts/`), filter/context bars, primary analytical surfaces (`src/features/`), and provenance/status badges (`src/components/`).
- **Restrained Motion:** Purposeful micro-transitions (`150ms–250ms`), with full respect for `prefers-reduced-motion`.

## 2. Typography

Font selection and hosting (self-hosted or third-party) are **OPEN (D4)**. Candidates:

- **Primary UI Sans:** A clean geometric/humanist sans-serif (candidates: `Inter`, `Plus Jakarta Sans`) for headings, navigation, labels, and body copy.
- **Monospace / Tabular Numerals:** A monospace font (candidate: `JetBrains Mono`) with `font-variant-numeric: tabular-nums` enforced across draw numbers, prize amounts, counts, percentages, and timestamps so columns and digits align cleanly without layout shift.

## 3. Design Tokens (Conceptual)

Token names below are the agreed semantic tiers. Concrete values and their verified contrast ratios are **OPEN (D5)**.

- **Surface Tokens:**
  - `--surface-canvas`: Deep obsidian background for main viewport
  - `--surface-panel`: Elevated dark slate surface for cards, tables, and chart containers
  - `--surface-elevated`: Higher-contrast surface for modals, popovers, and active rows
  - `--border-subtle`: Low-glare structural hairlines separating panels and cells
- **Text Tokens:**
  - `--text-primary`: High-contrast light neutral for primary content
  - `--text-secondary`: Muted neutral for supporting metadata and labels
  - `--text-muted`: Low-emphasis text for captions and disabled states
- **Accent Tokens:**
  - `--accent-primary`: Gold, reserved for primary actions, brand accent, and active navigation focus. Never used to signal a warning or any provenance status.
  - `--accent-secondary`: Precision cyan/blue accent for analytical series and interactive highlights
- **Status Tokens:**
  - `--status-verified`: Emerald green
  - `--status-warning`: Orange, reserved exclusively for warnings
  - `--status-quarantined`: Crimson
  - `--status-error`: Red, for system and request errors
  - `--status-unknown`: Neutral slate

## 4. Semantic & Provenance Status Colors

Every canonical provenance status has its own icon and its own label, paired with a color token, so meaning never relies on color alone:

| Provenance status | Color token | Icon | Label |
| :--- | :--- | :--- | :--- |
| `OFFICIAL_VERIFIED` | `--status-verified` | Verified icon | "Official · Verified" |
| `PROVISIONAL` | `--status-warning` | Provisional icon | "Provisional" (qualified as "Provisional · Derived" or "Provisional · Validated model" where applicable) |
| `MOCK_FIXTURE` | `--status-warning` | Mock icon | "Mock fixture" |
| `SIMULATION_UNVALIDATED` | `--status-warning` | Simulation icon | "Unvalidated simulation" |
| `QUARANTINED` | `--status-quarantined` | Quarantine icon | "Quarantined" |
| `UNKNOWN` | `--status-unknown` | Unknown icon | "Unknown status" |

| Non-provenance UI state | Color token | Icon | Label |
| :--- | :--- | :--- | :--- |
| Healthy | `--status-verified` | Healthy icon | "Healthy" |
| Conflict | `--status-quarantined` | Conflict icon | "Conflict" |
| Error | `--status-error` | Error icon | "Error" |

- **Distinct icons and labels:** No two provenance statuses share an icon or a label. Non-provenance states use icons distinct from every provenance icon. The final icon set is **OPEN (D5)**.
- **Validation evidence:** Model validation evidence is displayed separately from the provenance badge and never replaces or restyles it (`docs/ARCHITECTURE.md` §4).
- **Gold vs. orange:** Gold (`--accent-primary`) and orange (`--status-warning`) must remain visually distinguishable from each other; the verified distinction is part of **OPEN (D5)**.
- `PROVISIONAL`, `MOCK_FIXTURE`, and `SIMULATION_UNVALIDATED` share the warning color and are distinguished by their distinct icons and labels.
- `--status-unknown` is reserved for `UNKNOWN` and is not reused for other neutral UI.
- `--status-quarantined` and `--status-error` are separate tokens; whether their final hues differ beyond their icons is part of **OPEN (D5)**.

## 5. Accessibility Requirements

- **Contrast:** Maintain WCAG 2.1 AA contrast ratios (at least `4.5:1` for normal text, `3:1` for large text and UI boundaries).
- **Keyboard & Focus:** Full keyboard navigation, visible focus rings, logical tab order, and accessible modal/drawer focus traps.
- **Semantic Markup & ARIA:** Proper landmarks (`<main>`, `<nav>`, `<header>`), table headers, button/link semantics, and `aria-live` regions for dynamic loading, filter, and status updates.
- **Motion Preferences:** Honor `prefers-reduced-motion: reduce` across UI transitions and the Cinematic Introduction.

## 6. Visualization Library Evaluation (ECharts vs. Visx)

The charting library choice, along with the evaluation's owner and target milestone, is **OPEN (D10)**. Before it is finalized for Research Lab and Dashboard modules, a small comparative prototype will evaluate **Apache ECharts** and **Visx** against concrete criteria:

1. **Data Density & Chart Variety:** Performance on heatmaps (e.g., Jodi matrices), frequency/gap charts, and multi-series backtest views.
2. **Bundle Size & Tree-Shaking:** Impact on initial and route-level JavaScript bundle size.
3. **Customization & Composability:** Control over custom tooltips, annotations, and epistemic/provenance overlays.
4. **Accessibility & Responsiveness:** Resize handling across viewports, keyboard/screen-reader support, and maintainability.
