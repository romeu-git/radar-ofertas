# Radar de Ofertas — Frontend Site Map & Multi-Skill Design Specification

Mantido conforme o padrão `stitch-skills` (`stitch-loop` + `design-md`) em conjunto com `modern-web-guidance`, `google-ai-era-visual-identity` e `mcp-servers`.

## Temas Suportados ao Vivo (`data-ui-theme`)
1. **`atmospheric-glass` (Padrão ativo — Startup AI-Driven):** Inspirado em `@google/design.md/examples/atmospheric-glass` + metáfora "Energia" (`google-ai-era-visual-identity`). Fundo atmosférico profundo (`#0A0F1E` com gradientes sutis `#1E3A8A` / `#7E22CE` / `#DB2777`), superfícies de vidro fosco (`backdrop-filter: blur(20px) saturate(160%)`), bordas luminosas `rgba(255,255,255,0.14)` e tipografia de alto contraste.
2. **`simple-web` (Website Simples & Limpo):** Superfície branca pura `#FFFFFF`, zero efeitos pesados, bordas `#E5E7EB`, leitura direta e familiar para público geral não-técnico.
3. **`deal-hunter` (Natureza do Projeto — Alta Conversão):** Sidebar Graphite `#111318`, canvas Cool Pearl `#F8F9FC`, Solar Coral `#D9381E` para urgência e Emerald `#047857` para economia comprovada.

## Mapa de Rotas Frontend
- `/` — Dashboard (Hero Melhor Preço Efetivo + Banner Extensão + Gráfico Área/Ranking 30d + KPIs + Lista de Monitoramentos com `content-visibility: auto`)
- `/compare` — Comparador Cross-Marketplace (1º na cor da marca, 2º/3º neutros, agrupador visual Admin)
- `/coupons` — Hub Central de Cupons (Simulador de valor do carrinho + Tickets picotados com paleta oficial multi-tom)
- `/lists` & `/u/[slug]` — Estúdio de Vitrines Personalizáveis + Página Pública com OpenGraph dinâmico e 1-clique "Monitorar todos"
- `/products/[id]` — Detalhes do Produto (Score de Compra 0–100, Simulador Pix+Cashback vs Parcelado, Gráfico histórico, Seletor de ícones)
- `/alerts`, `/security`, `/settings`, `/admin`, `/admin/groups`, `/admin/analytics`
