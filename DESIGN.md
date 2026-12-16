---
version: alpha
name: Radar de Ofertas — Light Clean Glass & Caçador Tech Dark
description: Identidade visual oficial v1 do Radar de Ofertas — base clara espaçosa com glassmorphism limpo (referência Hostinger/Omnisend), toggle para Dark Mode Caçador Tech, tipografia Rubik + Roboto Mono e CTA coral de alta conversão com contraste WCAG AA.
---

# Radar de Ofertas — Official v1 Design System

## Overview

A identidade visual oficial do **Radar de Ofertas** combina a clareza editorial e o respiro visual de referências como **Hostinger** e **Omnisend** com a energia autêntica de quem encontra uma oferta real e comprovada. O **Modo Claro (`#F6F8FC`)** é o padrão da experiência, apoiado por superfícies translúcidas de vidro fosco (`rgba(255, 255, 255, 0.78)` + `backdrop-filter: blur(18px)` com fallback `@supports`). Com um clique no alternador de tema, o usuário ativa o **Modo Escuro Caçador Tech (`#0B0F19` / `#161C2C`)** persistido em `localStorage`.

Regra de ouro: **base neutra limpa + cor vibrante APENAS onde importa** — preço final em `R$`, desconto real verificado e CTA principal. As cores das lojas (Mercado Livre, Amazon Brasil e Shopee) são restritas à etiqueta pequena (`MarketplaceTag`).

## Colors

Todas as combinações de primeiro plano e fundo em `components` atendem ou excedem o critério **WCAG AA (≥ 4,5:1 para texto normal)**.

- **Modo Claro (Padrão — Hostinger / Omnisend):**
  - Fundo da página (`atmo-canvas` / `surface`): `#F6F8FC` com gradiente atmosférico sutil (`#DBEAFE`, `#E0E7FF`, `#FFEDD5`, `#D1FAE5`).
  - Cards Glassmorphism (`surface-card` `#FFFFFF` sobre `rgba(255, 255, 255, 0.78)` + `blur(18px)` + borda `rgba(226, 232, 240, 0.9)`).
  - Texto principal (`on-surface`): `#111827` | Texto secundário (`secondary`): `#475569`.
  - Sidebar clara recolhível (`rail` `#FFFFFF`, `rail-surface` `#F1F5F9`, `rail-border` `#E2E8F0`, `on-rail` `#111827`, `on-rail-muted` `#475569`).
- **Modo Escuro (Toggle — Caçador Tech Dark):**
  - Fundo da página (`dark-canvas`): `#0B0F19`.
  - Cards Glassmorphism Dark (`dark-surface-card` `#161C2C` sobre `rgba(22, 28, 44, 0.78)` + `blur(18px)` + borda `rgba(255, 255, 255, 0.10)`).
  - Texto principal (`dark-on-surface`): `#F8FAFC` | Texto secundário (`dark-secondary`): `#94A3B8`.
- **Cores de Destaque e Conversão (Ambos os Temas):**
  - **CTA Principal / Oferta Quente:** Laranja-Vermelho Coral `#EA3815` / `#FF4D2D` (`primary-cta` `#D63010` / `primary-hover` `#C82D0E` com texto `#FFFFFF` WCAG AA ≥ 4,8:1).
  - **Desconto Real / Mínima Histórica / Cupom:** Verde Esmeralda `#059669` (Claro, com `success-ink` `#047857` para texto normal WCAG AA ≥ 5,2:1) / `#22C55E` (Escuro — 8,3:1 sobre `#0B0F19`).
  - **Falsa Promoção / Alerta de Risco:** Vermelho `#DC2626` (4,83:1 com `#FFFFFF`, e `danger-ink` `#B91C1C` sobre `#FEF2F2`).
- **Cores dos Marketplaces (EXCLUSIVAMENTE em `MarketplaceTag`):**
  - **Mercado Livre:** `#FFE600` (Yellow), `#2D3277` (Navy Ink), `#3483FA` (Action Blue), `#FFFBE0` (Tint).
  - **Amazon Brasil:** `#FF9900` (Orange), `#232F3E` (Squid Ink), `#146EB4` (Prime Blue), `#FFF7EB` (Tint).
  - **Shopee:** `#EE4D2D` (Orange), `#D0011B` (Mall Red), `#FF7337` (Light Coral), `#FFEBE6` (Blush Tint), `#222222` (Charcoal).

```yaml
colors:
  atmo-canvas: "#F6F8FC"
  atmo-blue: "#DBEAFE"
  atmo-purple: "#E0E7FF"
  atmo-pink: "#FFEDD5"
  atmo-mint: "#D1FAE5"
  dark-canvas: "#0B0F19"
  dark-surface-card: "#161C2C"
  dark-border: "#263046"
  dark-on-surface: "#F8FAFC"
  dark-secondary: "#94A3B8"
  primary: "#EA3815"
  primary-hot: "#FF4D2D"
  primary-cta: "#D63010"
  on-primary: "#FFFFFF"
  primary-hover: "#C82D0E"
  primary-soft: "#FFF1EE"
  primary-ink: "#9A2411"
  rail: "#FFFFFF"
  rail-surface: "#F1F5F9"
  rail-border: "#E2E8F0"
  on-rail: "#111827"
  on-rail-muted: "#475569"
  secondary: "#475569"
  on-secondary: "#FFFFFF"
  accent: "#2563EB"
  on-accent: "#FFFFFF"
  accent-soft: "#EFF6FF"
  accent-ink: "#1E40AF"
  surface: "#F6F8FC"
  surface-card: "#FFFFFF"
  surface-subtle: "#EEF2F7"
  border-subtle: "#E2E8F0"
  on-surface: "#111827"
  success: "#059669"
  success-ink: "#047857"
  success-dark: "#22C55E"
  on-success: "#FFFFFF"
  success-soft: "#ECFDF5"
  danger: "#DC2626"
  danger-ink: "#B91C1C"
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

A tipografia via `next/font/google` separa títulos amigáveis e modernos de valores financeiros de leitura instantânea:

- **Interface e Títulos (`font-sans`):** **`Rubik`** (pesos `400`, `500`, `600`, `700`, `800`) — neo-grotesca com cantos levemente arredondados e excelente legibilidade em português.
- **Preços e Métricas (`font-price`):** **`Roboto Mono`** com `font-variant-numeric: tabular-nums` para todos os valores em reais (`R$ 1.379,00`), descontos (`-28%`) e códigos de cupom (`TECH100`).
- **Hierarquia do Card de Produto:** Preço final em `R$` bem grande (`price-xl` / `price-lg`), preço anterior riscado + selo de desconto limpo (`-XX%`). Parcelamento `12x` e simulação Pix permanecem exclusivamente na página `/products/[id]`.

```yaml
typography:
  display-kpi:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.025em
    fontFeature: '"tnum" 1'
  headline-lg:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  headline-md:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  body-md:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.45
  price-xl:
    fontFamily: "Roboto Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.025em
    fontFeature: '"tnum" 1'
  price-lg:
    fontFamily: "Roboto Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.02em
    fontFeature: '"tnum" 1'
  price-md:
    fontFamily: "Roboto Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
  label-caps:
    fontFamily: "Rubik, system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.07em
  code-mono:
    fontFamily: "Roboto Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
```

## Layout

Arquitetura limpa, espaçosa e focada em leitura rápida (referência Hostinger/Omnisend):

- **Desktop (`>= 1024px`):** Sidebar lateral esquerda fixa (`252px` expandida, recolhível para `76px` modo somente ícones) + canvas principal (`max-width: 1320px`) com alternador de tema Claro/Escuro.
- **Dashboard:** Gráfico comparativo grande no topo (aberto por padrão) com botão recolher/expandir, barra fixa de busca/filtros com alternador **Grade ↔ Lista** e cards espaçosos com foco no preço final.
- **Vitrine Pública (`/u/[slug]`):** Layout mobile-first estilo **Linktree de ofertas** (1 coluna limpa, foto, preço gigante, `lastCheckedAt` relativo, aviso de afiliado visível e apenas 1 botão de compartilhamento).
- **Performance (`modern-web-guidance`):** Cards repetidos usam `content-visibility: auto` e `contain-intrinsic-size`, e não há uso de `background-attachment: fixed` nem `@import` bloqueante.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  sidebar-width: 252px
  sidebar-collapsed: 76px
  gutter: 20px
  card-padding: 20px
```

## Elevation & Depth

Camadas translúcidas leves em vez de sombras pesadas:

- **Glassmorphism Claro (Padrão):** `rgba(255, 255, 255, 0.78)` + `backdrop-filter: blur(18px)` + borda `rgba(226, 232, 240, 0.9)` com fallback sólido (`rgba(255, 255, 255, 0.96)`) protegido por `@supports (backdrop-filter: blur(1px))`.
- **Glassmorphism Escuro (Caçador Tech):** `rgba(22, 28, 44, 0.78)` + `backdrop-filter: blur(18px)` + borda `rgba(255, 255, 255, 0.10)` com fallback sólido (`rgba(22, 28, 44, 0.96)`).

## Shapes

Geometria amigável e moderna:

- Controles, inputs e botões: `10px` (`md`).
- Cards glassmorphism e tickets de cupom: `16px` (`lg`).
- Modais e destaques: `20px` (`xl`).
- Badges de desconto e tags de marketplace: `9999px` (`full`).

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

Transições leves com propriedades individuais de transform (`translate`, `scale`, `rotate`) conforme `modern-web-guidance`:

- Hover de cards e botões em `140ms` (`ease-out`).
- Abertura de painéis e modais em `200ms`.
- Efeitos chamativos (chama/brilho) restritos a ofertas realmente quentes, **sempre respeitando `@media (prefers-reduced-motion: reduce)`**.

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

- **Tom de voz:** Empolgado de amigo achando oferta quente, mas 100% transparente e baseado em dados verificados (português brasileiro).
- **Capitalização:** Sentence case em títulos, botões e descrições; `label-caps` apenas para rótulos de seção e eyebrows.
- **Números e datas:** Sempre `R$ 1.379,00`, descontos limpos (`-28%`) e data/hora relativa de verificação (`Verificado há 12 min`).

## Components

Todos os tokens de componente abaixo foram validados para contraste WCAG AA (≥ 4,5:1).

```yaml
components:
  page-canvas:
    backgroundColor: "{colors.atmo-canvas}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
  page-canvas-dark:
    backgroundColor: "{colors.dark-canvas}"
    textColor: "{colors.dark-on-surface}"
    typography: "{typography.body-md}"
  card-surface:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 20px
  card-surface-dark:
    backgroundColor: "{colors.dark-surface-card}"
    textColor: "{colors.dark-on-surface}"
    typography: "{typography.body-md}"
    rounded: "{rounded.lg}"
    padding: 20px
  card-secondary-text-dark:
    backgroundColor: "{colors.dark-surface-card}"
    textColor: "{colors.dark-secondary}"
    typography: "{typography.body-sm}"
  dark-border-divider:
    backgroundColor: "{colors.dark-border}"
    height: 1px
  hot-deal-dark-highlight:
    backgroundColor: "{colors.dark-canvas}"
    textColor: "{colors.primary-hot}"
    typography: "{typography.price-lg}"
    rounded: "{rounded.lg}"
    padding: 16px
  dark-discount-text:
    backgroundColor: "{colors.dark-surface-card}"
    textColor: "{colors.success-dark}"
    typography: "{typography.price-md}"
  atmo-tint-blue:
    backgroundColor: "{colors.atmo-blue}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  atmo-tint-purple:
    backgroundColor: "{colors.atmo-purple}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  atmo-tint-pink:
    backgroundColor: "{colors.atmo-pink}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  atmo-tint-mint:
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
  surface-base-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
  surface-well:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
  surface-divider:
    backgroundColor: "{colors.border-subtle}"
    height: 1px
  button-primary:
    backgroundColor: "{colors.primary-cta}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  button-primary-dark-accent:
    backgroundColor: "{colors.dark-canvas}"
    textColor: "{colors.primary}"
    typography: "{typography.price-xl}"
    rounded: "{rounded.md}"
    padding: 12px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  button-affiliate:
    backgroundColor: "{colors.success-ink}"
    textColor: "{colors.on-success}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  price-discount-hero-dark:
    backgroundColor: "{colors.dark-canvas}"
    textColor: "{colors.success}"
    typography: "{typography.price-xl}"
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
    textColor: "{colors.success-ink}"
    typography: "{typography.label-caps}"
    rounded: "{rounded.full}"
    padding: 6px
  badge-fake-promo:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger-ink}"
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

- **Do** manter o Modo Claro (`#F6F8FC`) como padrão com glassmorphism suave (`rgba(255,255,255,0.78)` + `blur(18px)` + fallback `@supports`) e oferecer o toggle para Caçador Tech Dark (`#0B0F19` / `#161C2C`).
- **Do** destacar o preço final em `R$` com `Roboto Mono` + `tabular-nums`, preço anterior riscado e selo de desconto limpo na capa do card.
- **Do** manter cores de marketplaces exclusivamente na `MarketplaceTag` e exibir `lastCheckedAt` relativo + aviso de afiliado na vitrine `/u/[slug]`.
- **Don't** usar restos da paleta antiga bege/teal (`#0F766E`, `#EFECE4`, `#E2DFD5`, `#E6F4F1`), poluir a capa dos cards com `12x`/Pix, usar `background-attachment: fixed` ou ignorar `prefers-reduced-motion`.
