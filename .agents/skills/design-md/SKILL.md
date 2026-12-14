---
name: design-md
description: Use Google Labs @google/design.md specification and CLI to maintain, lint, export, and apply the project's DESIGN.md visual identity across all UI components and pages.
---

# DESIGN.md Skill (`@google/design.md`)

This project uses the official `@google/design.md` specification and CLI toolchain (`designmd`) to define and enforce its visual identity.

## Workflow
1. Always read `DESIGN.md` at the repository root before creating or modifying any UI component, page, chart, or stylesheet.
2. Treat the YAML tokens in `DESIGN.md` as the single source of truth for colors, typography, spacing, border radius (`rounded`), motion, and component styling.
3. Never introduce ad-hoc hex colors or inconsistent corner radii that contradict `DESIGN.md`.
4. After updating `DESIGN.md`, validate and export tokens:
   - Lint specification & WCAG AA contrast (4.5:1): `npm run design:lint`
   - Export Tailwind v3 theme tokens: `npm run design:export`
   - Compare revisions against regressions: `npx designmd diff DESIGN.md <other.md>`
5. Follow the prose sections (`Overview`, `Elevation & Depth`, `Voice & Content Strategy`, `Do's and Don'ts`) strictly — especially tabular numerals (`tabular-nums`) for prices, tonal layering instead of heavy drop shadows, and sentence-case Brazilian Portuguese copy.
