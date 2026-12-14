---
name: modern-web-guidance
source: https://github.com/GoogleChrome/modern-web-guidance
description: Google Chrome Modern Web Guidance for native browser performance (LCP, INP, CLS), modern CSS capabilities (content-visibility, individual transforms, color-mix, :has()), and zero-bloat frontend architecture.
---

# Modern Web Guidance (`GoogleChrome/modern-web-guidance`)

Enforce native browser performance and modern CSS best practices across **Radar de Ofertas**:

1. **Rendering Performance & Layout Isolation:**
   - Apply `content-visibility: auto` paired with `contain-intrinsic-size` on repeated off-screen product rows, coupon ticket grids, and comparison cards to keep initial render and Interaction to Next Paint (INP) fast even with 100+ monitored items.
   - Never use CSS `@import` inside stylesheets (avoids render-blocking request chains).
2. **Smooth, GPU-Friendly Motion:**
   - Prefer individual transform properties (`translate`, `scale`, `rotate`) over combined `transform` shorthands, avoiding unexpected stacking-context jumps on hover.
   - Respect `@media (prefers-reduced-motion: reduce)` globally and disable heavy backdrop-blur animations when reduced motion is active.
3. **Modern Native CSS over Runtime JS:**
   - Use CSS custom properties (`var(--ui-*)`), `:has()`, `tabular-nums`, and native `<dialog>` / Radix primitives instead of heavy layout JavaScript.
   - Guard `backdrop-filter: blur(...)` with `@supports (backdrop-filter: blur(1px))` fallbacks so legibility never degrades on low-power devices or older engines.
4. **Core Web Vitals Discipline:**
   - Protect LCP on above-the-fold hero spotlight cards, avoid layout shifts (CLS = 0) with explicit thumbnail dimensions (`ProductThumbnail`), and avoid blocking hydration with large unsplit bundles.
