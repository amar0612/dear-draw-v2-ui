# Design System — Dear Draw V2 UI

## 1. Design Direction

Dear Draw V2 UI adopts a **dark-first global fintech and data-intelligence aesthetic**—calm, high-precision, legible under low or bright ambient light, and free of generic admin-template clutter.

- **Primary Mode:** Dark interface by default (`--surface-canvas` / `--surface-panel`), designed for extended analytical sessions and high-density numerical tables/charts.
- **Layout Hierarchy:** Clear visual separation between navigation shell (`src/layouts/`), filter/context bars, primary analytical surfaces (`src/features/`), and provenance/status badges (`src/components/`).
- **Restrained Motion:** Purposeful micro-transitions (`150ms–250ms`), with full respect for `prefers-reduced-motion`.

## 2. Typography

- **Primary UI Sans:** Clean geometric/humanist sans-serif (e.g., `Inter` or `Plus Jakarta Sans`) for headings, navigation, labels, and body copy.
- **Monospace / Tabular Numerals:** Monospace font (e.g., `JetBrains Mono`) with `font-variant-numeric: tabular-nums` enforced across draw numbers, prize amounts, counts, percentages, and timestamps so columns and digits align cleanly without layout shift.

## 3. Design Tokens (Conceptual)

Tokens are organized into semantic tiers:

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
  - `--accent-primary`: Refined gold/amber accent for primary actions and active navigation focus
  - `--accent-secondary`: Precision cyan/blue accent for analytical series and interactive highlights

## 4. Semantic & Provenance Status Colors

Status colors pair distinct hues with text labels and icons so meaning never relies on color alone:

- **Verified / Healthy (`OFFICIAL_VERIFIED`, healthy status):** Emerald green
- **Warning (`PROVISIONAL`, `MOCK_FIXTURE`, `SIMULATION_UNVALIDATED`, warning states):** Amber / gold warning tone
- **Quarantined / Conflict / Error (`QUARANTINED`, error state):** Crimson / red alert tone
- **Neutral (`UNKNOWN`, neutral state):** Neutral slate tone (reserved for `UNKNOWN`)

## 5. Accessibility Requirements

- **Contrast:** Maintain WCAG 2.1 AA contrast ratios (at least `4.5:1` for normal text, `3:1` for large text and UI boundaries).
- **Keyboard & Focus:** Full keyboard navigation, visible focus rings, logical tab order, and accessible modal/drawer focus traps.
- **Semantic Markup & ARIA:** Proper landmarks (`<main>`, `<nav>`, `<header>`), table headers, button/link semantics, and `aria-live` regions for dynamic loading, filter, and status updates.
- **Motion Preferences:** Honor `prefers-reduced-motion: reduce` across UI transitions and the Cinematic Introduction.

## 6. Visualization Library Evaluation (ECharts vs. Visx)

Before finalizing the charting library for Research Lab and Dashboard modules, a small comparative prototype will evaluate **Apache ECharts** and **Visx** against concrete criteria:

1. **Data Density & Chart Variety:** Performance on heatmaps (e.g., Jodi matrices), frequency/gap charts, and multi-series backtest views.
2. **Bundle Size & Tree-Shaking:** Impact on initial and route-level JavaScript bundle size.
3. **Customization & Composability:** Control over custom tooltips, annotations, and epistemic/provenance overlays.
4. **Accessibility & Responsiveness:** Resize handling across viewports, keyboard/screen-reader support, and maintainability.