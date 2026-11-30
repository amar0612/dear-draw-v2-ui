# Open Decisions Register — Dear Draw V2 UI

This register lists decisions that are unresolved as of Phase 1. Every entry is **OPEN** until approved by the repository owner; when resolved, record the decision, date, and approver here and update the referenced documents.

Identifiers `D0`–`D12` are decision identifiers. Milestone identifiers (`M1`, `M2`, …) are reserved for implementation milestones; `M1` is the first implementation milestone, whose scope is defined by decision `D0`.

| ID | Status | Decision needed | Referenced in | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| D0 | **OPEN** | Define the milestone plan, including the scope and acceptance criteria of the first implementation milestone (M1). | `README.md` (introduction) | Phase 2 start |
| D1 | **OPEN** | Provenance wire format: the backend field name and values that carry provenance status, and the backend attribute that carries model validation evidence. | `docs/ARCHITECTURE.md` §4 | `HttpAdapter`, Zod schemas |
| D2 | **OPEN** | Source of truth for types before an official OpenAPI specification exists (proposed: interim types derived from Zod schemas in `contracts/schemas/`). | `docs/API_INTEGRATION.md` §3 | Contracts, mock fixtures |
| D3 | **OPEN** | Core tooling: router, data-fetching library, styling approach, PWA plugin, package manager, and Node version. | `docs/ARCHITECTURE.md` §1 | Project scaffold |
| D4 | **OPEN** | Typography: primary sans (`Inter` or `Plus Jakarta Sans`), monospace font, and font hosting (self-hosted or third-party). | `docs/DESIGN_SYSTEM.md` §2 | Design tokens, PWA precache |
| D5 | **OPEN** | Concrete token values, verified WCAG 2.1 AA contrast, gold vs. orange distinguishability, quarantined vs. error hues, and the final icon set for provenance statuses and UI states. | `docs/DESIGN_SYSTEM.md` §3–§4 | Component styling |
| D6 | **OPEN** | Whether a light mode is in scope, and if so in which phase. | `docs/DESIGN_SYSTEM.md` §1 | Token structure |
| D7 | **OPEN** | Authentication transport (cookie or bearer token), as determined by the backend. | `docs/ARCHITECTURE.md` §5, `docs/API_INTEGRATION.md` §4 | `HttpAdapter`, service-worker rules |
| D8 | **OPEN** | Internationalization and locale formatting (language, currency, number, and date formats) for the Global Ecosystem. | `README.md` §1 | Formatting utilities |
| D9 | **OPEN** | CI tooling: linter, secret scanner, API boundary enforcement tool, service-worker cache test approach, and coverage thresholds. | `docs/TESTING.md` §2 | CI configuration |
| D10 | **OPEN** | Charting library (Apache ECharts or Visx), plus the evaluation owner and target milestone. | `docs/DESIGN_SYSTEM.md` §6 | Dashboard, Research Lab charts |
| D11 | **OPEN** | Branch protection settings for `main` and `develop`, PR merge method, and hotfix path. | `docs/BRANCHING_STRATEGY.md` §1, `README.md` §4 | Integration workflow |
| D12 | **OPEN** | Whether historical descriptive statistics are computed by the backend or client-side. | `docs/ARCHITECTURE.md` §4 | Research Lab, Dashboard |
