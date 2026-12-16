# Radar de Ofertas — Frontend Site Map & Official v1 Design Specification

Mantido conforme `stitch-skills` (`design-md` + `stitch-loop`), `modern-web-guidance` e a régua oficial `.agents/rules/design-system.md` (que sempre tem precedência sobre skills antigas).

## Sistema Visual Oficial v1 (`DESIGN.md` + `tailwind.tokens.json`)

- **Modo Claro Padrão (Referência Hostinger / Omnisend):**
  - Canvas `#F6F8FC` com gradiente atmosférico sutil (sem `background-attachment: fixed`).
  - Cards Glassmorphism (`rgba(255, 255, 255, 0.78)` + `backdrop-filter: blur(18px)` + borda `rgba(226, 232, 240, 0.9)`) com fallback sólido `@supports`.
  - Texto `#111827` / secundário `#475569`.
- **Modo Escuro Caçador Tech (Toggle com persistência em `localStorage` + classe `dark` no `<html>`):**
  - Canvas `#0B0F19`, cards glassmorphism dark `rgba(22, 28, 44, 0.78)` + borda `rgba(255, 255, 255, 0.10)`, texto `#F8FAFC` / `#94A3B8`.
  - Inicialização anti-FOUC via script inline protegido pelo `nonce` dinâmico da CSP em `src/app/layout.tsx`.
- **Tipografia (`next/font/google`):**
  - Interface e títulos (`font-sans`): **`Rubik`** (pesos 400, 500, 600, 700, 800).
  - Preços e métricas (`font-price`): **`Roboto Mono`** com `tabular-nums`.
- **Cores de Destaque & Conversão (WCAG AA — zero restos bege/teal):**
  - CTA Principal / Oferta Quente: Coral `#EA3815` / `#FF4D2D` (`#D63010` / hover `#C82D0E`, texto `#FFFFFF`).
  - Desconto Real / Mínima Histórica: Esmeralda `#059669` (`#047857` texto AA no Claro) / `#22C55E` (Escuro).
  - Falsa Promoção / Alerta: Vermelho `#DC2626`.
  - Cores dos marketplaces (ML, Amazon, Shopee) restritas exclusivamente à `MarketplaceTag`.

## Mapa de Rotas Frontend (Estado v1)

- `/` — **Dashboard:**
  - Sidebar lateral esquerda recolhível no desktop (`252px` ↔ `76px` modo ícones) + drawer mobile + `ThemeToggle` Claro/Escuro.
  - Gráfico comparativo grande no topo (`MultiProductChart`, aberto por padrão) com botão **Recolher / Expandir**; `PATCH /api/auth/preferences` dispara somente após interação real do usuário.
  - Barra fixa (`sticky`) de busca, filtros rápidos (incluindo *Em oferta*) e alternador **Grade ↔ Lista**.
  - Capa limpa do card de produto: preço final gigante em `R$` (`font-price`), preço anterior riscado e selo `-XX%` (sem parcelamento `12x` nem simulação Pix na capa).
  - Efeito chamativo de chama/brilho na oferta quente respeitando `@media (prefers-reduced-motion: reduce)`.
  - Modal central `AddMonitorDialog` mostrando apenas **URL + Preço-alvo + Canal** por padrão (restante em *"Opções avançadas"*) e modal central para *"Editar alerta"*.
  - `ExtensionBanner` oculto por padrão (extensão Chrome MV3 congelada na v1).
- `/products/[id]` — **Detalhes do Produto:** histórico completo 90d, simulador Pix + Cashback vs parcelamento `10x/12x`, calibração e regras de alerta.
- `/u/[slug]` — **Vitrine Pública (Linktree de Ofertas):**
  - Layout mobile-first 1 coluna limpa (foto + preço gigante + botão grande fácil de tocar no celular).
  - Personalização livre de cores/temas CSS e fundos SVG mantida (sem `backgroundAttachment: "fixed"`).
  - Data/hora relativa da última verificação (`lastCheckedAt`) em cada produto + aviso claro de afiliado + apenas 1 botão de compartilhamento (WhatsApp no hero; duplicata removida do header).
- `/lists` — **Estúdio de Vitrines:** personalização de temas/cores/banners CSS e reordenação; upload de imagem em disco desativado na v1.
- `/compare`, `/coupons`, `/alerts`, `/security`, `/settings`, `/login`, `/register`, `/admin`, `/admin/groups`, `/admin/analytics` — alinhados à paleta oficial sem restos bege/teal (`#0F766E`, `#EFECE4`, `#E2DFD5`, `#E6F4F1`).

## Itens Congelados na v1 (Anti-Scope Creep)
- Extensão Chrome MV3 (`ExtensionBanner` oculto).
- Upload de imagem de fundo em disco (`/api/lists/[id]/background`).
- Billing / Planos pagos e scraping HTML não-oficial.
