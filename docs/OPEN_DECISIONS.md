# Open Decisions Register — Dear Draw V2 UI

This register lists decisions that are unresolved as of Phase 1. Every entry is **OPEN** until approved by the repository owner; when resolved, record the decision, date, and approver here and update the referenced documents.

Identifiers `M0`–`M12` are decision identifiers, not milestones. Milestone definitions themselves are decision `M0`.

| ID | Status | Decision needed | Referenced in | Blocks |
| :--- | :--- | :--- | :--- | :--- |
| M0 | **OPEN** | Define the milestone plan, including the scope and acceptance criteria of the first implementation milestone (M1). | — | Phase 2 start |
| M1 | **OPEN** | Provenance wire format: the backend field name and values that carry provenance status, and the backend attribute that carries model validation evidence. | `docs/ARCHITECTURE.md` §4 | `HttpAdapter`, Zod schemas |
| M2 | **OPEN** | Source of truth for types before an official OpenAPI specification exists (proposed: interim types derived from Zod schemas in `contracts/schemas/`). | `docs/API_INTEGRATION.md` §3 | Contracts, mock fixtures |
| M3 | **OPEN** | Core tooling: router, data-fetching library, styling approach, PWA plugin, package manager, and Node version. | `docs/ARCHITECTURE.md` §1 | Project scaffold |
| M4 | **OPEN** | Typography: primary sans (`Inter` or `Plus Jakarta Sans`), monospace font, and font hosting (self-hosted or third-party). | `docs/DESIGN_SYSTEM.md` §2 | Design tokens, PWA precache |
| M5 | **OPEN** | Concrete token values, verified WCAG 2.1 AA contrast, gold vs. orange distinguishability, and quarantined vs. error hues. | `docs/DESIGN_SYSTEM.md` §3–§4 | Component styling |
| M6 | **OPEN** | Whether a light mode is in scope, and if so in which phase. | `docs/DESIGN_SYSTEM.md` §1 | Token structure |
| M7 | **OPEN** | Authentication transport (cookie or bearer token), as determined by the backend. | `docs/ARCHITECTURE.md` §5, `docs/API_INTEGRATION.md` §4 | `HttpAdapter`, service-worker rules |
| M8 | **OPEN** | Internationalization and locale formatting (language, currency, number, and date formats) for the Global Ecosystem. | `README.md` §1 | Formatting utilities |
| M9 | **OPEN** | CI tooling: linter, secret scanner, API boundary enforcement tool, service-worker cache test approach, and coverage thresholds. | `docs/TESTING.md` §2 | CI configuration |
| M10 | **OPEN** | Charting library (Apache ECharts or Visx), plus the evaluation owner and target milestone. | `docs/DESIGN_SYSTEM.md` §6 | Dashboard, Research Lab charts |
| M11 | **OPEN** | Branch protection settings for `main` and `develop`, PR merge method, and hotfix path. | `docs/BRANCHING_STRATEGY.md` §1 | Integration workflow |
| M12 | **OPEN** | Whether historical descriptive statistics are computed by the backend or client-side. | `docs/ARCHITECTURE.md` §4 | Research Lab, Dashboard |
