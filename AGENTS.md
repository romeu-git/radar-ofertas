# AGENTS.md — Governança do Projeto Radar de Ofertas

Este arquivo define o escopo, as prioridades, as travas de segurança e o estilo de comunicação que todo agente e subagente (incluindo workers de `/swarm`) deve seguir neste repositório.

---

## 1. Contexto do Produto e do Fundador

- **Produto:** **Radar de Ofertas** — plataforma web de monitoramento de preços, histórico transparente, alertas de queda/estoque e vitrines públicas compartilháveis com links de afiliado.
- **Público inicial (v1 — próximos 30 dias):** O fundador + um grupo pequeno de amigos/testadores convidados (fluxo multiusuário simples e sem fricção, sem necessidade de cobrança/billing agora) + visitantes públicos nas vitrines `/u/[slug]`.
- **Prazo crítico:** Lançar a **v1 real em produção antes de `2027-01-04`**.
- **Perfil do fundador (regra obrigatória de comunicação):**
  - O fundador **não é programador**, mas gosta da parte técnica e acompanha muito bem quando há contexto.
  - **Sempre** mantenha os termos técnicos reais quando forem úteis, mas acompanhe cada conceito de uma **breve contextualização/explicação prática** (o que é e qual impacto gera no produto, na segurança ou no usuário).
  - **Nunca** invente dados, métricas ou resultados de teste. Toda conclusão precisa de prova verificável (`arquivo:linha` ou output real de comando).

---

## 2. Arquitetura Atual (Produção)

- **Frontend / Backend:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS 3.4 + Recharts.
- **Banco de Dados:** Prisma 6 com **PostgreSQL no Neon** (`prisma/schema.postgresql.prisma` para produção; `DATABASE_URL` pooled + `DIRECT_URL` unpooled).
- **Hospedagem:** Vercel (`main` = produção).
- **Integração prioritária v1:** API Oficial do Mercado Livre (`GET /items/{id}` e `GET /products/{id}` via OAuth 2.0) + Telegram Bot para alertas reais.

---

## 3. Caminho Crítico da v1 vs. Kill-List (Anti-Scope Creep)

### ✅ Obrigatório para a v1 (foco absoluto)
1. **Mercado Livre 100% real (sem mock):** consulta real via API oficial (`priceSource = "LIVE_API"`), links de saída (`/api/out/[productId]`) com tags reais de afiliado (`matt_tool`/`matt_word`) e cron resiliente (falha em 1 item nunca derruba o lote).
2. **Alerta real no Telegram:** queda de preço / preço-alvo / volta ao estoque entregando mensagem real (`NotificationLog.status = "SENT"`).
3. **Experiência simples para amigos/testadores:** login/cadastro limpos, adicionar produto em poucos cliques (opções avançadas recolhidas) e dashboard claro com visual vibrante de varejo/promoção (ver `.agents/rules/design-system.md`).
4. **Vitrine pública `/u/[slug]` pronta para compartilhar:** visual de alta conversão, aviso de afiliado visível e **data/hora da última verificação (`lastCheckedAt`)** em cada produto.
5. **Segurança e compliance real:** zero credenciais vazadas, allowlists corretas (incluindo `mercadolivre.com` e `s.shopee.com.br`), proteção anti-SSRF/CSRF/open-redirect e sem tags de afiliado fictícias em produção.

### 🧊 Congelado na v1 (NÃO investir tempo nem expandir sem pedido explícito)
- **Extensão Chrome Manifest V3** (`extensions/radar-ofertas-coupons/`): manter oculta/desativada na UI (`ExtensionBanner` oculto por padrão).
- **Billing / Planos pagos (`FREE`/`PRO`/`AGENCY`) e `/api/webhooks/payments`**: não mexer na v1.
- **Upload de imagem de fundo de vitrine** (`/api/lists/[id]/background` e `data/uploads/wishlists`): manter desabilitado (conflita com middleware 128 KB e storage efêmero da Vercel); usar apenas temas/cores CSS.
- **Coleta automática de Amazon e Shopee:** só ativar quando houver credenciais oficiais (Creators API/PA-API e Shopee Open API `generateShortLink`). Quando `USE_MOCK_SCRAPERS="false"`, retornar aviso amigável de "Em breve" em vez de erro 500.
- **Central de grupos WhatsApp / Evolution API:** focar apenas em Telegram Bot na v1.

---

## 4. Fluxo de Trabalho Multi-Agente (`/swarm`)

Ao trabalhar com vários agentes em paralelo neste projeto:
- Divida o trabalho por frentes independentes (ex.: `backend`, `frontend`, `reviewer`) usando workspaces isolados (`share`) para quem edita código.
- **Sempre inclua um papel `reviewer` (auditor/verificador)** que revisa os diffs dos outros agentes, contesta furos de lógica/segurança/design e só libera a entrega após todos os gates passarem.
- **Portão de qualidade obrigatório (Definition of Done):** nenhuma entrega está pronta sem passar com exit `0` em:
  1. `npm.cmd run typecheck`
  2. `npm.cmd run lint`
  3. `npm.cmd run test`
  4. `npm.cmd run build`
- **Aprovação humana obrigatória:** ao terminar, resuma em português simples o que foi feito, o que foi testado e peça o **"OK"** do fundador antes de qualquer merge na `main` ou deploy em produção.
