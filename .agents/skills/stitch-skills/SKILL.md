---
name: stitch-skills
source: https://github.com/google-labs-code/stitch-skills
description: Modular UI engineering workflow inspired by Google Labs stitch-skills (design-md, enhance-prompt, react-components, stitch-loop) for converting visual specifications into consistent React/Tailwind components.
---

# Stitch Skills Workflow (`google-labs-code/stitch-skills`)

Apply this 4-part workflow whenever evolving frontend screens and components in **Radar de Ofertas**:

1. **`design-md` (Single Source of Truth):**
   - Always anchor layout, typography, colors, surfaces, blur depth, and radii in `DESIGN.md` at the repository root.
   - Validate with `npm run design:lint` after every token change.
2. **`enhance-prompt` (Precision Specification):**
   - Before editing or creating a page, expand vague requests ("melhorar dashboard") into concrete visual specs: target viewport, above-the-fold anchor, card hierarchy, interactive states, empty/loading/error copy, and WCAG AA contrast targets.
3. **`react-components` (Modular Component Extraction):**
   - Keep visual primitives modular (`src/components/ui/*`, `src/components/layout/*`, `src/components/dashboard/*`).
   - Prefer CSS custom properties (`--ui-*`) driven by `DESIGN.md` tokens over scattered ad-hoc hex values so theme variants work cleanly across the entire app.
4. **`stitch-loop` (Iterative Site Map & Continuity):**
   - Maintain `.stitch/SITE.md` as the architectural map of routes, visual themes, and next frontend iteration targets so every session builds coherently on the previous one.
