---
version: alpha
name: Radar de Ofertas — Pastel Atmospheric Glass & Deal Intelligence
description: Soft pastel & warm neutral frosted crystalline glassmorphism inspired by Google Labs @google/design.md (atmospheric-glass), preserving atmospheric gradients with high-contrast marketplace intelligence and WCAG AA legibility.
---

# Radar de Ofertas — Atmospheric Glass & Deal Intelligence Design System

## Overview

**Pastel Atmospheric Glass & Deal Intelligence** pairs Google Labs' `examples/atmospheric-glass` frosted crystalline lenses (`backdrop-filter: blur(20px) saturate(145%)`) with a calm **Warm Alabaster (`#F6F4F0`)** neutral canvas bathed in soft pastel ambient gradients (**Periwinkle `#C7D2FE`**, **Lilac `#E9D5FF`**, **Blush `#FDE2E4`**, **Mint `#D1FAE5`**). Verified historical lows shine in **Emerald Profit** (`#047857`), deal actions pop in **Indigo Glass** (`#5B5FC7`) and **Solar Coral** (`#D9381E`), and official marketplace brand hexes render reliably via inline styles.

## Colors

Every foreground/background pair meets or exceeds WCAG AA contrast (4.5:1 for normal text).

- **Pastel Atmospheric Backdrop (`atmo-canvas` #F6F4F0, `atmo-blue` #C7D2FE, `atmo-purple` #E9D5FF, `atmo-pink` #FDE2E4, `atmo-mint` #D1FAE5):** Calm pastel ambient gradient powering the frosted crystalline depth.
- **Neutral Frosted Rail (`rail` #ECE8E1 & `rail-surface` #F6F4F0 with `on-rail` #1C202A):** Soft frosted neutral command rail keeping focus on price signals.
- **Indigo Focus (`accent` #5B5FC7) & Solar Coral (`primary` #D9381E):** Primary interactive actions, active filters, and hot-drop highlights.
- **Emerald Profit (`success` #047857):** Verified lowest historical prices, net effective deal winners, and monetized affiliate purchase CTAs.
- **Crystalline Card (`surface-card` #FFFFFF over frosted alpha 0.72):** Crisp frosted glass surfaces separated by luminous hairline borders.
- **Crimson Alert (`danger` #B91C1C):** Fake-promotion ("metade do dobro") warnings, lockouts, and destructive controls.
- **Amber Ledger (`warning` #92400E):** Cooldown anti-spam locks and pending broadcast approvals.
- **Official Marketplace Brand Systems:**
  - **Mercado Livre:** `#FFE600` (Primary Yellow), `#2D3277` (Corporate Navy Ink), `#3483FA` (UI Action Blue), `#FFFBE0` (Soft Yellow Tint).
  - **Amazon Brasil:** `#FF9900` (Amazon Orange), `#232F3E` (Squid Ink), `#146EB4` (Prime Blue — also used in Analytics charts), `#FFF7EB` (Soft Amber Tint).
  - **Shopee:** `#EE4D2D` (Shopee Orange), `#D0011B` (Shopee Mall Red), `#FF7337` (Supporting Coral), `#FFEBE6` (Official Blush Tint), `#222222` (Charcoal Text).

```yaml
colors:
  atmo-canvas: "#F6F4F0"
  atmo-blue: "#C7D2FE"
  atmo-purple: "#E9D5FF"
  atmo-pink: "#FDE2E4"
  atmo-mint: "#D1FAE5"
  primary: "#D9381E"
  on-primary: "#FFFFFF"
  primary-hover: "#B82B14"
  primary-soft: "#FFF1EE"
  primary-ink: "#9A2411"
  rail: "#ECE8E1"
  rail-surface: "#F6F4F0"
  rail-border: "#DDD8CE"
  on-rail: "#1C202A"
  on-rail-muted: "#5A6275"
  secondary: "#5A6275"
  on-secondary: "#FFFFFF"
  accent: "#5B5FC7"
  on-accent: "#FFFFFF"
  accent-soft: "#EEF0FF"
  accent-ink: "#3F439E"
  surface: "#F6F4F0"
  surface-card: "#FFFFFF"
  surface-subtle: "#F0EDE7"
  border-subtle: "#E2DFD8"
  on-surface: "#14171F"
  success: "#047857"
  on-success: "#FFFFFF"
  success-soft: "#ECFDF5"
  danger: "#B91C1C"
  on-danger: "#FFFFFF"
  danger-soft: "#FEF2F2"
  warning: "#92400E"
  warning-soft: "#FEF3C7"
  ml-primary: "#FFE600"
  ml-secondary: "#2D3277"
  ml-action: "#3483FA"
  ml-tint: "#FFFBE0"
  amazon-primary: "#FF9900"
  amazon-secondary: "#232F3E"
  amazon-prime: "#146EB4"
  amazon-tint: "#FFF7EB"
  shopee-primary: "#EE4D2D"
  shopee-deep: "#D0011B"
  shopee-light: "#FF7337"
  shopee-tint: "#FFEBE6"
  shopee-ink: "#222222"
```

## Typography

Typographic contrast separates calm editorial headlines from high-precision tabular financial figures:

- **Headlines & UI Copy:** Clean geometric sans-serif (`Plus Jakarta Sans`, `Inter`, system sans) with tight negative tracking on hero numbers and KPI counters.
- **Prices, Coupons & Telemetry:** Monospace tabular figures (`JetBrains Mono`, `tabular-nums`) for all BRL prices (`R$ 1.379,00`), coupon codes (`TECH100`), percentage deltas (`-28,0%`), and affiliate URLs.
- **Eyebrows & Table Headers:** Crisp `11px` uppercase labels (`0.07em` tracking) to structure dense information without visual noise.

```yaml
typography:
  display-kpi:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 30px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.03em
    fontFeature: '"tnum" 1'
  headline-lg:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.025em
  headline-md:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-md:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.45
  price-lg:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
    fontFeature: '"tnum" 1'
  price-md:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
  label-caps:
    fontFamily: "Plus Jakarta Sans, Inter, system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.07em
  code-mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
```

## Layout

The platform uses a **Crystalline Atmospheric Command-Rail Shell** (with live switcher supporting `atmospheric-glass`, `simple-web`, and `deal-hunter`):

- **Desktop (`>= 1024px`):** Fixed `252px` frosted glass left sidebar with grouped navigation, active luminous accent indicator, live 3-theme preview selector, and scrollable main canvas (`max-width: 1280px`) over the atmospheric backdrop.
- **Performance Isolation (`modern-web-guidance`):** Product monitor rows apply `content-visibility: auto` and `contain-intrinsic-size` so long lists stay instant without jank.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  sidebar-width: 252px
  gutter: 16px
  card-padding: 20px
```

## Elevation & Depth

Depth uses **frosted crystalline glass layering** instead of heavy opaque shadows:

- **Atmospheric Backdrop:** Soft multi-stop radial orbs (`#1E3A8A`, `#7E22CE`, `#DB2777`) anchored behind the canvas.
- **Glass Lenses:** Translucent frosted cards (`backdrop-filter: blur(20px) saturate(165%)`) with luminous `rgba(255,255,255,0.72)` borders and subtle inset top specular highlight (`inset 0 1px 0 rgba(255,255,255,0.85)`), always guarded by `@supports (backdrop-filter: blur(1px))`.
- **AI Energy Hero:** Deep atmospheric glass hero card blending `#1E3A8A → #7E22CE → #DB2777` behind the **Melhor Preço Efetivo Agora** spotlight.

## Shapes

Soft crystalline geometry adapted from `examples/atmospheric-glass`:

- Controls, inputs, and buttons: `10px` (`md`).
- Frosted glass cards and coupon tickets: `16px` (`lg`).
- Hero banners and modal dialogs: `20px` (`xl`).
- Status badges and marketplace pills: `9999px` (`full`).

```yaml
rounded:
  none: 0px
  sm: 6px
  md: 10px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

GPU-friendly transitions using individual CSS transform properties (`translate`, `scale`) per `modern-web-guidance`:

- State hovers and border illumination complete in `140ms`.
- Surface reveals enter smoothly in `200ms` with ease-out deceleration.
- Strictly honor `prefers-reduced-motion: reduce` globally.

```yaml
motion:
  state-change:
    duration: 140ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 130ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Ágil, transparente e orientado a economia real (português brasileiro).
- **Capitalization:** Sentence case em títulos, botões e descrições; `label-caps` reservado a seções da sidebar, eyebrows e cabeçalhos de tabela.
- **Numbers, dates, and units:** Sempre `R$ 1.379,00`, percentuais com sinal (`-28,0%`), e datas `DD/MM/AAAA HH:mm`.

## Components

Every component token below is mapped to verified WCAG AA color combinations.

```yaml
components:
  atmospheric-hero:
    backgroundColor: "{colors.atmo-blue}"
    textColor: "{colors.on-surface}"
    typography: "{typography.headline-lg}"
    rounded: "{rounded.xl}"
    padding: 24px
  atmospheric-energy-pill:
    backgroundColor: "{colors.atmo-purple}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  atmospheric-pink-accent:
    backgroundColor: "{colors.atmo-pink}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  atmospheric-mint-accent:
    backgroundColor: "{colors.atmo-mint}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  sidebar-rail:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.on-rail}"
    typography: "{typography.body-sm}"
    padding: 16px
    width: 252px
  sidebar-item-active:
    backgroundColor: "{colors.rail-surface}"
    textColor: "{colors.on-rail}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 10px
  sidebar-muted-label:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.on-rail-muted}"
    typography: "{typography.label-caps}"
  sidebar-divider:
    backgroundColor: "{colors.rail-border}"
    height: 1px
  page-canvas:
    backgroundColor: "{colors.atmo-canvas}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
  surface-base-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
  card-surface:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 20px
  surface-well:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
  surface-divider:
    backgroundColor: "{colors.border-subtle}"
    height: 1px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 38px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 38px
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 38px
  button-affiliate:
    backgroundColor: "{colors.success}"
    textColor: "{colors.on-success}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 38px
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-danger}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 36px
  coupon-ticket:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-ink}"
    typography: "{typography.code-mono}"
    rounded: "{rounded.md}"
    padding: 8px
  badge-cobalt:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  badge-historical-low:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  badge-fake-promo:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  badge-warning:
    backgroundColor: "{colors.warning-soft}"
    textColor: "{colors.warning}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  chip-mercado-livre:
    backgroundColor: "{colors.ml-primary}"
    textColor: "{colors.ml-secondary}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  coupon-ml-stub:
    backgroundColor: "{colors.ml-tint}"
    textColor: "{colors.ml-secondary}"
    rounded: "{rounded.lg}"
  ml-action-accent:
    backgroundColor: "{colors.ml-action}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
  chip-amazon:
    backgroundColor: "{colors.amazon-secondary}"
    textColor: "{colors.amazon-primary}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  coupon-amazon-stub:
    backgroundColor: "{colors.amazon-tint}"
    textColor: "{colors.amazon-secondary}"
    rounded: "{rounded.lg}"
  amazon-prime-badge:
    backgroundColor: "{colors.amazon-prime}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
  chip-shopee:
    backgroundColor: "{colors.shopee-deep}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  coupon-shopee-stub:
    backgroundColor: "{colors.shopee-tint}"
    textColor: "{colors.shopee-ink}"
    rounded: "{rounded.lg}"
  shopee-primary-badge:
    backgroundColor: "{colors.shopee-primary}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
  shopee-light-accent:
    backgroundColor: "{colors.shopee-light}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
```

## Do's and Don'ts

- **Do** float content on translucent crystalline lenses (`backdrop-filter: blur(20px)`) over the warm neutral `#F6F4F0` canvas bathed in pastel `#C7D2FE` / `#E9D5FF` / `#FDE2E4` / `#D1FAE5` mist while preserving ≥ 4.5:1 WCAG AA text contrast.
- **Do** apply `content-visibility: auto` on repeated feed cards (`modern-web-guidance`) and individual transform properties for smooth hover feedback.
- **Do** preserve official marketplace hex colors on all product/coupon tags and keep Amazon in Prime Blue (`#146EB4`) in Analytics.
- **Don't** sacrifice financial readability for excessive transparency or introduce blocking CSS `@import` chains.
