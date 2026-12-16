---
trigger: glob
globs: "src/app/**/*.tsx, src/components/**/*.tsx, src/app/globals.css, tailwind.config.ts"
description: Identidade visual oficial do Radar de Ofertas definida pelo fundador — base clara com toggle para Dark Mode Caçador Tech, glassmorphism limpo (referência Hostinger/Omnisend), CTA laranja-vermelho coral, foco no preço final e vitrine estilo Linktree.
---

# Design System Oficial — Radar de Ofertas

## 1. Personalidade, Referências e Posicionamento
- **Posicionamento:** Ferramenta para **mix geral de produtos** que combina **tom empolgado de amigo achando oferta quente** com **confiança absoluta nos dados** (zero promessa falsa, zero cara de spam).
- **Referências visuais (O que ESPELHAR):** **Hostinger** e **Omnisend** — layout limpo, muito respiro visual, hierarquia óbvia, cards elegantes, tipografia amigável e moderna.
- **Anti-referência (O que EVITAR):** **Edifier** — e-commerce denso, poluído, blocos apertados e visual datado.
- **Tema (Light + Dark Toggle):**
  - **Modo Claro como padrão** (limpo, espaçoso, alta leitura) com **botão de alternância (`theme toggle`) para Modo Escuro** (estilo **Caçador Tech Dark** — `#0B0F19` / `#161C2C`, alto contraste).
  - Persistir a preferência de tema do usuário (ex.: `localStorage` + classe `dark` no `<html>`).

## 2. Paleta Oficial (Vibrante Porém Contida)
Regra de ouro: **base neutra limpa + cor vibrante APENAS onde importa** (preço final, desconto real e CTA principal).

### Modo Claro (Padrão)
- **Fundo da página:** `#F6F8FC` com gradiente atmosférico sutil que valoriza o glassmorphism (sem virar carnaval).
- **Cards (Glassmorphism):** `rgba(255, 255, 255, 0.78)` + `backdrop-filter: blur(18px)` + borda `rgba(226, 232, 240, 0.9)` + sombra suave.
- **Texto principal:** `#111827` | **Texto secundário:** `#475569`.

### Modo Escuro (Toggle — Caçador Tech)
- **Fundo da página:** `#0B0F19`.
- **Cards (Glassmorphism Dark):** `rgba(22, 28, 44, 0.78)` + `backdrop-filter: blur(18px)` + borda `rgba(255, 255, 255, 0.10)`.
- **Texto principal:** `#F8FAFC` | **Texto secundário:** `#94A3B8`.

### Cores de Destaque e Conversão (Ambos os Temas — WCAG AA)
- **CTA Principal / Oferta Quente:** Laranja-Vermelho Coral `#EA3815` / `#FF4D2D` (hover `#C82D0E`, texto `#FFFFFF`).
- **Desconto Real / Mínima Histórica / Cupom:** Verde Esmeralda `#059669` (Claro) / `#22C55E` (Escuro).
- **Falsa Promoção / Alerta de Risco:** Vermelho `#DC2626`.
- **Cores dos Marketplaces (ML, Amazon, Shopee):** usar **APENAS na etiqueta pequena (`MarketplaceTag`)** — nunca colorir bordas ou cards inteiros com a cor da loja.
- **Proibido:** restos da paleta antiga bege/teal (`#0F766E`, `#EFECE4`, `#E2DFD5`, `#E6F4F1`) em modais como `AddMonitorDialog`.

## 3. Tipografia (via `next/font/google` em `src/app/layout.tsx`)
- **Interface e Títulos (`font-sans`):** **`Rubik`** (neo-grotesca estilo Roboto com cantos levemente arredondados e amigáveis; pesos 400, 500, 600, 700, 800).
- **Preços e Métricas (`font-price`):** **`Roboto Mono`** (ou `JetBrains Mono`) com `font-variant-numeric: tabular-nums`.
- **Hierarquia do Card de Produto:**
  1. **Protagonista nº 1:** **Preço final em R\$ bem grande e em negrito**.
  2. **Protagonista nº 2:** Preço anterior riscado + selo de desconto limpo (`-XX%`).
  3. **Limpeza obrigatória na capa do card:** mostrar apenas **preço à vista + desconto limpo** (parcelamento `12x` e simulação Pix ficam na página de detalhes `/products/[id]`, nunca poluindo o card).
  4. **Respiro visual:** menos produtos por linha, padding generoso e espaçamento confortável entre elementos.

## 4. Layout, Navegação e Componentes
- **Sidebar lateral esquerda recolhível (Desktop):** fixa à esquerda com botão para colapsar (modo somente ícones) e ganhar área útil; drawer responsivo no mobile.
- **Topo do Dashboard:** Gráfico comparativo grande no topo (padrão aberto) **com botão para recolher/expandir** quando o usuário quiser focar direto na lista de produtos.
- **Lista de Produtos no Dashboard:**
  - **Barra fixa de busca e filtros** no topo da lista (chips rápidos por loja/promoção).
  - **Botão para alternar visualização:** **Grade de Cards** ↔ **Lista Horizontal**.
- **Modais e Páginas:**
  - Ações como "Monitorar produto" e "Editar alerta" abrem em **Modal central** (`Dialog`), mostrando por padrão apenas **URL + Preço-alvo + Canal**, com configurações extras recolhidas em *"Opções avançadas"*.
  - Detalhes completos do produto (histórico completo, simulador Pix/parcelamento) abrem em **página dedicada** (`/products/[id]`).
- **Vitrine Pública (`/u/[slug]`):**
  - Layout padrão mobile-first estilo **"Linktree de ofertas"** (1 coluna limpa, foto + preço final gigante + botão grande fácil de clicar no celular).
  - **Personalização livre mantida** (cores, layout, banner CSS — upload de imagem em disco permanece congelado na v1 até haver Object Storage).
  - Exibir sempre a **data/hora relativa da última verificação (`lastCheckedAt`)** em cada item (confiança nos dados) e manter apenas **1 botão de compartilhamento** para não competir com o botão de compra.
- **Animações e Feedback:**
  - **Efeitos chamativos valorizados** em ofertas realmente quentes (ex.: chama/brilho no CTA de melhor preço efetivo, sempre respeitando `prefers-reduced-motion`).
  - Avisos de ação via **Toasts** flutuantes (`sonner`) no canto superior direito.
  - Ocultar `ExtensionBanner` por padrão enquanto a extensão Chrome MV3 estiver congelada na v1.
