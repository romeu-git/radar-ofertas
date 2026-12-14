# Auditoria Completa, Histórico de Decisões, Falhas e Roadmap — Radar de Ofertas

**Última atualização:** Dezembro de 2026 (Revisão v6 — Auditoria Principal Engineer: STRIDE, Matriz RBAC 29 Rotas, PostgreSQL/Redis & Prova em Chromium)  
**Repositório:** `radar-ofertas` (Next.js 15 App Router, TypeScript, Tailwind CSS, Recharts, Prisma ORM, Zod, Vitest, `@google/design.md`)

Este documento serve como **memória arquitetural e auditoria técnica viva** da plataforma **Radar de Ofertas**. Ele registra todas as etapas executadas, o **motivo técnico e de negócio ("porquê")** de cada decisão, as **falhas, erros e dificuldades reais** enfrentadas ao longo do desenvolvimento e a **visão estratégica para as próximas fases**.

---

## 1. Linha do Tempo das Etapas e Decisões Arquiteturais (Com Motivos)

### Etapa 1 e 2 — Fundação Arquitetural e Core do MVP
- **Decisão:** Adotar **Next.js 15 (App Router + Server Components)** com **Prisma ORM** (SQLite local para setup zero-fricção no MVP, schema compatível com PostgreSQL), **Zod** em todas as entradas de API e **Adapter Pattern** duplo (`MarketplaceAdapter` + `NotificationChannel`).
- **Por quê:**
  - *Adapter Pattern nos Marketplaces (`MercadoLivreAdapter`, `AmazonAdapter`, `ShopeeAdapter`, `MockMarketplaceAdapter`):* Permite desenvolver, testar e demonstrar 100% do produto via flag `USE_MOCK_SCRAPERS=true` sem depender imediatamente de chaves comerciais pagas ou aprovações de API, isolando mudanças futuras de cada loja em um único arquivo por marketplace.
  - *Adapter Pattern nas Notificações (`EmailChannel`, `TelegramChannel`, `WhatsAppChannel`):* Centraliza a trava anti-spam (`cooldownHours`) e a gravação auditável em `NotificationLog`, garantindo que nenhum canal dispare alertas duplicados.
  - *Snapshots imutáveis (`PriceSnapshot`):* Nunca sobrescrever preços históricos. Sem série temporal imutável é matematicamente impossível comprovar "Menor Preço Histórico" ou detectar "Falsa Promoção" (inflação artificial antes da liquidação).
  - *Restrição de resumos periódicos a E-mail e Telegram (bloqueando WhatsApp):* WhatsApp Business / Cloud API cobra por conversa ativa; restringir resumos periódicos a canais gratuitos/baratos protege a margem operacional desde o Dia 1.

### Etapa 3 — Motor de Gatilhos, Central de Grupos e Simulador Admin
- **Decisão:** Criar `/api/cron/check-prices` (acionável por agendador via Bearer Token ou manualmente pelo Admin via `POST`), Central de Grupos (`/admin/groups`) com aprovação humana antes do disparo, e fila de ofertas detectadas automaticamente (`BroadcastOffer`).
- **Por quê:** Grupos de WhatsApp e Telegram punem ruído. Enviar ofertas automaticamente sem revisão humana gera cancelamentos em massa quando há preço errado ou produto sem estoque. A fila `PENDING -> Aprovar e Disparar` combina detecção automática com curadoria editorial em 1 clique.

### Etapa 4 — Primeira Auditoria Crítica (Defeitos D1–D11) & Diagnóstico do Mercado Livre
- **Decisão:** Parar para auditar o código antes de empilhar novas telas, corrigindo 11 defeitos estruturais e aplicando as 2 melhorias de alta prioridade:
  1. **Materialização O(1) de inteligência em `Product` (`src/lib/intelligence/materialize.ts`):** Em vez de carregar todos os snapshots de cada produto toda vez que o Dashboard abre (problema clássico de N+1 e crescimento linear), materializamos `allTimeLowCents`, `avg30dCents`, `change30dPercent`, `isFakePromo` e `sparklineJson` diretamente na linha do produto a cada atualização.
  2. **Worker de Resumos Periódicos (`/api/cron/send-digests`):** Agrupa variações por `(userId, digestFrequency, digestChannel)` com janela controlada por `lastDigestSentAt`.
  3. **Correção do fluxo do Mercado Livre (`MLB46401915` e `MLB64322156`):** Classificação entre Catálogo (`/p/MLB...`) e Item (`/MLB-...`), remoção de tracking em `#fragment`, suporte a OAuth2 Bearer (`client_credentials` ou token direto), sinalização explícita `Preço simulado (Mock)` e calibração manual de preço (`PATCH /api/products/[id]`).

### Etapa 5 — Hardening de Segurança, Design System `@google/design.md` e Hub de Cupons
- **Decisão:** Preparar a base para monetização real (usuários com login/senha e pagamentos futuros) e elevar drasticamente a identidade visual com a skill oficial `@google/design.md` (`DESIGN.md` validado via `npm run design:lint`).
- **Por quê:**
  - *Segurança pré-monetização:* Sessões revogáveis no banco (`Session` + `tokenHash`), lockout por tentativas falhas + rate-limit distribuído (pronto para Redis), recuperação de senha com token hasheado (`PasswordResetToken`), proteção CSRF (`Origin`/`Host`) em mutações, criptografia **AES-256-GCM** para `authToken` de webhooks, proteção **anti-SSRF** em webhooks, endpoint de webhooks de pagamento (`/api/webhooks/payments`) com verificação **HMAC** e idempotência (`WebhookEvent`), e `AuditLog`. *(Nota: 2FA foi explicitamente descartado pelo proprietário neste estágio pela natureza do negócio e para evitar atrito de entrada).*
  - *Visual **Graphite & Solar Coral**:* Substituir a estética genérica por uma barra lateral permanente em grafite escuro (`#111318`), superfície clara (`#F8F9FC`), destaques em coral (`#D9381E`), números tabulares (`JetBrains Mono` / `tabular-nums`) e **paletas oficiais documentadas de cada marketplace** (`Mercado Livre #FFE600 / #2D3277 / #3483FA`, `Amazon #FF9900 / #232F3E / #146EB4`, `Shopee #EE4D2D / #D0011B / #FF7337 / #FFEBE6`).
  - *Hub Central de Cupons + Comparador Cross-Marketplace + Extensão Manifest V3:* Como nenhum marketplace brasileiro oferece API pública que "resgate cupom remotamente dentro de um site terceiro" (por segurança de sessão/cookies do checkout), a arquitetura mais crível e funcional sem custos é o **combo**: Hub centralizado + cálculo automático de *Melhor Preço Efetivo* + botão 1-clique que copia o cupom e injeta `#radar_coupon=` no link de afiliado + Extensão Chrome/Edge local (`extensions/radar-ofertas-coupons`) com handshake de detecção no banner do Dashboard.
  - *Decisão visual específica no Comparador:* Remover avisos de "falsa promoção" da aba `/compare`, destacando o 1º lugar com a borda oficial do marketplace vencedor e mantendo o 2º e 3º (mais caro) em cinza neutro/transparente — foco puro em decisão de compra limpa.

### Etapa 6 (v3) — 5 Ideias de Produto + 4 Melhorias de Segurança
- **Decisão:** Expandir retenção, aquisição orgânica e monetização sem adicionar custos de infraestrutura:
  1. **Vitrines Compartilháveis (`/lists` e pública `/u/[slug]`):** Transforma usuários e o próprio admin em canais de distribuição orgânica (link na bio, grupos, YouTube) onde todo clique usa links de afiliado.
  2. **Alerta de Volta ao Estoque (`OUT_OF_STOCK -> IN_STOCK`):** Itens muito disputados (consoles, GPUs, eletrônicos em promoção) esgotam rápido; notificar o retorno ao estoque gera altíssima conversão.
  3. **Importação em Massa (`/api/monitors/bulk`) + Agrupador Visual (`/api/compare`):** Reduz drasticamente o trabalho operacional de cadastrar e comparar dezenas de produtos.
  4. **Simulador de Preço Real (Pix + Cashback vs. Parcelado sem Juros):** Diferencial de inteligência financeira raro em comparadores comuns — calcula o valor presente das parcelas (usando rendimento mensal estimado ~0,85% a.m.) contra desconto à vista + cashback.
  5. **Painel de Performance de Afiliados (`/admin/analytics`):** Mede cliques granulares (`AffiliateClickEvent`) por marketplace, origem (`DASHBOARD`, `COMPARE`, `WISHLIST`, `GROUP`, `PRODUCT_DETAIL`) e estimativa de comissão.
  6. **4 melhorias de segurança/qualidade:** Voto único por usuário em cupons (`CouponVote`), persistência da seleção do gráfico no Dashboard (`localStorage`), validação anti-open-redirect em `affiliateLandingUrl` (`url-safety.ts`) e **CSP com `nonce` criptográfico dinâmico por requisição** sem `unsafe-inline`/`unsafe-eval` em produção.

### Etapa 7 (v4 — Atual) — Acate das Melhorias, Redesign do Gráfico, Ícones, Estúdio de Vitrine & Amazon Azul
- **Decisão e Por quê:**
  1. **Anti-Bot / Click-Fraud em `/api/out/[productId]` (`bot-guard.ts` + rate-limit):** Ao compartilhar links no WhatsApp/Telegram/redes sociais, robôs de preview (`WhatsApp`, `TelegramBot`, `facebookexternalhit`, `Googlebot`) acessam a URL automaticamente. Ignorar bots na gravação de `AffiliateClickEvent` (mantendo o redirect 302 funcional) evita inflação artificial de cliques e comissão estimada.
  2. **Privacidade (`displayAuthor`), Rate-Limit e Entitlements (`maxWishlists`) em Vitrines:** Evita expor o nome completo de cadastro em links públicos `/u/[slug]` e prepara limites por plano (`FREE`: 2, `PRO`: 20, `AGENCY`: 100) contra abuso/enumeração.
  3. **Integridade de Cliques de Grupos (`source=GROUP`):** `resolveGroupBroadcastUrl()` gera `/api/out/[productId]?source=GROUP` automaticamente quando `NEXT_PUBLIC_APP_URL` é um domínio `https://` público (e mantém o link de afiliado direto em `localhost` para nunca quebrar mensagens testadas localmente).
  4. **Novo Gráfico do Dashboard (`AreaChart` Gradiente + `Ranking 30d` em Barras Horizontais):** Um gráfico linear simples em Reais distorcia a leitura quando o usuário comparava um item de R\$ 100 com outro de R\$ 3.500 (o item barato ficava achatado no eixo X). O novo componente alinhado ao `DESIGN.md` (cabeçalho Graphite `#111318`, micro-KPIs da cesta, curvas em área com gradiente e alternância para **Ranking 30d em barras** e **Base 0% normalizada**) resolve o problema de escala e eleva drasticamente a percepção de valor.
  5. **Miniatura Inteligente + Seletor de Ícones (`ProductThumbnail` + `ProductIconPicker`):** Usa a primeira imagem oficial do anúncio por padrão, mas quando a imagem não está disponível/reconhecida (ou por preferência visual do cliente), oferece 16 ícones curados salvos em `Product.customIcon` — e ao usar `next/image` com `unoptimized`, elimina 100% dos warnings restantes de `@next/next/no-img-element` no `next lint`.
  6. **Estúdio de Personalização de Vitrines (`/lists` + `/u/[slug]`):** Permite personalizar assinatura pública, presets, fundo da página, banner (sólido/gradiente), cor/borda dos cards, cor de destaque, arredondamento e layout (`2 col`, `3 col`, `Lista`) com **Live Preview** e **auto-contraste WCAG automático (`isDarkHexColor`)** para impedir combinações ilegíveis e bloquear CSS injection.
  7. **Amazon em Azul Oficial (`#146EB4`) no Painel de Performance:** Diferencia imediatamente a barra da Amazon (`#146EB4` — Amazon Prime Blue oficial) do laranja da Shopee (`#EE4D2D`) e do amarelo/marinho do Mercado Livre (`#FFE600`/`#2D3277`), eliminando conflito cromático entre dois tons quentes lado a lado no gráfico empilhado.

---

## 2. Registro de Defeitos Corrigidos (D1–D15)

| ID | Severidade | Defeito Encontrado | Motivo Técnico & Correção Aplicada |
| :--- | :--- | :--- | :--- |
| **D1** | Crítica | `GET /api/cron/check-prices` mutava banco via cookie `ADMIN` | Risco de CSRF via tags `<img>`/`<iframe>`. Restrito a `Bearer CRON_SECRET` no `GET`; sessão admin apenas no `POST`. |
| **D2** | Crítica | `authToken` de webhooks exposto em plaintext + risco de SSRF | Mascarado como `hasAuthToken: boolean`, criptografado em repouso (AES-256-GCM) e protegido por `validateSafeWebhookUrl()` contra IPs privados/loopback/metadata cloud. |
| **D3** | Crítica | Fallbacks hardcoded de `AUTH_SECRET`, `CRON_SECRET` e `ENCRYPTION_KEY` | Fail-fast obrigatório em `NODE_ENV === "production"` se variáveis forem ausentes ou curtas. |
| **D4** | Alta | `PATCH /api/monitors/[id]` permitia zerar todos os critérios ("monitoramento zumbi") | Validação combinada de estado atual + payload garantindo ao menos 1 regra ativa. |
| **D5** | Alta | Oferta manual aceitava `promoPrice >= originalPrice` | `.refine()` no Zod bloqueando desconto negativo/zero antes de ir para grupos. |
| **D6** | Média | Cadastro de produto já monitorado descartava coleta duplicada | Consulta prévia no DB + cache de 15 minutos antes de acionar adapter. |
| **D7** | Média | KPI "Economia Potencial" incluía falsas promoções e itens esgotados | Filtrado para somar somente `inStock === true && !isFakePromo`. |
| **D8** | Média | `DELETE` em IDs inexistentes e JSON malformado retornavam HTTP 500 | Tratamento explícito retornando `404` / `400`. |
| **D9** | Média | Links encurtados (`amzn.to`, `shope.ee`) retornavam erro genérico | Detecção explícita com orientação clara até implementação de resolvedor `HEAD` anti-SSRF. |
| **D10** | Baixa | Central de Grupos sem filtros por status | Abas `Pendentes`, `Disparados`, `Descartados` e `Todos` com contadores. |
| **D11** | Alta | Estética genérica sem Design System formal nem garantia WCAG AA | Adoção de `@google/design.md` (`DESIGN.md` com 0 erros/0 warnings), tabular numerals e cores oficiais das marcas. |
| **D12** | Alta | Voto ilimitado em cupons permitia manipular taxa de acerto | `CouponVote @@unique([userId, couponId])` + rate-limit + troca atômica. |
| **D13** | Alta | `affiliateLandingUrl` sem allowlist abria risco de Open Redirect | `validateMarketplaceAffiliateUrl()` exige HTTPS + domínios oficiais dos 3 marketplaces. |
| **D14** | Alta | CSP estática com `unsafe-inline` / `unsafe-eval` em produção | CSP com `nonce` dinâmico por requisição em `middleware.ts` + `layout.tsx` (16/16 scripts SSR com nonce). |
| **D15** | Média | Bots/previewers de WhatsApp/Telegram inflavam cliques em `/api/out` | `isAutomatedBotUserAgent()` + rate-limit por IP mantém redirect 302 mas ignora contagem de bots. |

---

## 3. Falhas, Erros Reais e Dificuldades Enfrentadas Durante o Desenvolvimento

Documentar os percalços reais é essencial para evitar regressões futuras:

1. **Bloqueios da API real do Mercado Livre (`403 PolicyAgent` e `401`):**
   - *O que aconteceu:* Ao testar links reais enviados pelo usuário (`/p/MLB46401915` e `/p/MLB64322156`), chamadas públicas sem autenticação à API do ML foram barradas por `PA_UNAUTHORIZED_RESULT_FROM_POLICIES`, e o HTML público redireciona para `/gz/account-verification` (trava anti-bot que não deve ser burlada).
   - *Como resolvemos:* Implementamos o roteamento correto `/products/{id}` vs `/items/{id}`, suporte oficial a OAuth2 Bearer no adapter, badge transparente `Simulado` quando `USE_MOCK_SCRAPERS=true`, e calibração manual de preço no MVP.
2. **Cache corrompido do Next.js (`Cannot find module './897.js'`):**
   - *O que aconteceu:* Ao rodar `next build` enquanto um servidor Next.js antigo ainda ocupava a porta `3000`, os chunks da pasta `.next` ficaram misturados, causando erro de runtime no navegador.
   - *Regra aprendida:* Sempre encerrar o processo na porta `3000` e apagar `.next` antes de executar um novo `next build`.
3. **Travamento `EPERM` do Prisma no Windows (`query_engine-windows.dll.node`):**
   - *O que aconteceu:* No Windows, o processo Node em execução mantém lock exclusivo sobre a DLL do Prisma; rodar `prisma generate` sem parar o servidor falhava com `EPERM`.
   - *Regra aprendida:* Sempre encerrar o servidor antes de alterações de schema (`prisma db push` / `prisma generate`).
4. **Particularidades do Windows PowerShell 5.1 & Sandbox:**
   - ExecutionPolicy bloqueava `npm.ps1` (resolvido usando `npm.cmd` e `npx.cmd`); redirecionamento `>` criava arquivos `UTF-16LE` com BOM quebrando JSON (resolvido escrevendo UTF-8 explícito); `next/font/google` falhava em builds offline no sandbox (resolvido usando stacks tipográficas limpas no `globals.css`).
5. **Falha de contraste WCAG AA detectada pelo `designmd lint`:**
   - *O que aconteceu:* Texto branco `#FFFFFF` sobre o azul `#3483FA` do Mercado Livre gerava contraste `3.64:1` (abaixo do mínimo AA `4.5:1`).
   - *Como resolvemos:* Ajustamos o token `ml-action-accent` para texto `#111318` (`5.32:1`), atingindo 0 erros e 0 avisos no linter oficial.
6. **Bug sutil no teste de adulteração AES-256-GCM e no tipo de retorno de voto:**
   - *AES-GCM:* Adicionar 1 caractere solto ao final de um base64url era ignorado silenciosamente pelo decodificador; corrigimos o teste para alterar um caractere interno do ciphertext, garantindo falha real da tag de autenticação GCM.
   - *Voto em Cupons:* A API retornava `userVote: "WORKED" | "FAILED"` enquanto o estado React usava `boolean | null`. Corrigido antes do build e validado via teste E2E live.
7. **Comparação de escalas no Gráfico Multi-Produto:**
   - *Dificuldade:* Plotar produtos de R\$ 90 e R\$ 4.000 em um gráfico linear único tornava as variações dos itens baratos invisíveis.
   - *Solução:* Novo gráfico com **Variação % Normalizada (Base 0%)** por padrão + **Modo Ranking 30d em Barras Horizontais**.
8. **Indisponibilidade ocasional do subagente de webview integrado:**
   - *Dificuldade:* Quando a janela do Hub não está anexada, o webview retorna `WEBVIEW_UNAVAILABLE`.
   - *Mitigação:* Criamos scripts automatizados E2E em Node que validam SSR, status HTTP, cookies, headers CSP/nonce, tags `<script>`, APIs de mutação, anti-bot, anti-open-redirect e banco real.

---

## 4. Decisão Estratégica em Aberto: Painel de Performance de Afiliados (Só Admin vs. Multi-Afiliados)

O usuário levantou uma pergunta-chave de modelo de negócio:
> *"Esse painel de performance de afiliados funciona somente para mim? Ou sua ideia é que a plataforma também funcione para afiliados, e que eles possam verificar sua performance?"*

### Como funciona HOJE (v4):
- Atualmente `/admin/analytics` é **exclusivo do Administrador (`role === "ADMIN"`)**, pois todas as tags de afiliado (`AMAZON_AFFILIATE_TAG`, `MERCADOLIVRE_AFFILIATE_MATT_TOOL`, `SHOPEE_AFFILIATE_ID`) vêm do `.env` global da plataforma. Ou seja, **você** é o dono da operação e monetiza todos os cliques gerados pelos usuários comuns, pelas vitrines e pelos grupos.

### Os Dois Caminhos de Negócio Possíveis (e o Porquê de Cada Um):

| Dimensão | Modelo A — B2C Caçador + Você Monetiza (Atual) | Modelo B — SaaS Multi-Afiliados / Criadores (B2B2C) |
| :--- | :--- | :--- |
| **Quem usa a plataforma** | Consumidores finais monitoram preços; **você** opera a Central de Grupos e fica com 100% das comissões de afiliado. | Influenciadores, donos de grupos de ofertas e afiliados pagam assinatura (ex.: Plano `AGENCY` R\$ 97/mês) e cadastram **suas próprias tags** Amazon/ML/Shopee. |
| **Painel de Performance** | Exclusivo do Admin (`/admin/analytics`). | Cada afiliado pagante vê **seu próprio** painel `/analytics` filtrado por `ownerUserId` (cliques das **suas** vitrines `/u/[slug]` e dos **seus** grupos), enquanto o Admin vê a visão global do SaaS. |
| **Vantagens** | Simplicidade máxima; você captura 100% da comissão das vitrines compartilhadas pelos usuários gratuitos. | Receita recorrente previsível (MRR de assinatura) + forte apelo de venda para criadores de conteúdo que querem vitrines bonitas + automação de grupos + métricas próprias. |
| **Riscos / Cuidados** | Depende 100% do tráfego e da conversão de afiliado (receita variável). | Exige isolamento multi-tenant rigoroso (`ownerId` em `AffiliateClickEvent`, criptografia das tags/webhooks por usuário, e regra clara: usuário `FREE` usa as tags da plataforma; usuário `AGENCY` usa as próprias tags!). |

### Recomendação de Arquiteto (Modelo Híbrido — Melhor dos Dois Mundos):
- **Plano `FREE` e `PRO` (Consumidor Caçador):** Monitora preços, usa Comparador, Hub de Cupons e cria vitrines; os links de afiliado usam **as suas tags da plataforma** (monetizando sua base gratuita). O painel de performance continua invisível para eles.
- **Plano `AGENCY / AFILIADO` (Criadores & Donos de Grupos):** Paga mensalidade (ex.: R\$ 79–97/mês) para destravar: (1) cadastro das **próprias tags de afiliado** (Amazon/ML/Shopee), (2) sua própria **Central de Grupos**, (3) **Vitrines personalizadas sem marca d'água** e (4) seu **Painel de Performance de Afiliados individual** mostrando cliques das suas vitrines e grupos!

---

## 5. Discussão de Design — Liberdade de Personalização das Vitrines

Na v4, entregamos o primeiro **Estúdio Visual da Vitrine** com:
- 6 presets prontos, 5 seletores de cor (`pageBg`, `bannerBg`, `cardBg`, `cardBorder`, `accentColor`), estilo do banner (`Gradiente` vs `Sólido`), cantos dos cards (`md`/`xl`/`2xl`), 3 layouts (`2 col`, `3 col`, `Lista`), assinatura pública (`displayAuthor`) e **Live Preview**.

**Por que aplicamos "Liberdade com Guardrails" (em vez de CSS livre):**
1. **Segurança:** Permitir CSS arbitrário ou HTML livre em páginas públicas (`/u/[slug]`) abre vetores de XSS, phishing visual e exfiltração de dados via CSS. Validar tudo via Zod hex estrito (`#RRGGBB`) e enums elimina esse risco.
2. **Legibilidade garantida:** Usuários frequentemente escolhem combinações de baixo contraste (ex.: fundo escuro com texto escuro). A função `isDarkHexColor()` calcula luminância WCAG automaticamente para manter o texto sempre legível.
3. **Consistência de conversão:** Mantivemos os badges oficiais dos marketplaces e a clareza de preço/cupom intactos para não prejudicar a taxa de clique (CTR).

**Próximos upgrades possíveis para discutir nas Vitrines:**
- **Imagem de capa / Banner com foto ou padrões geométricos** (presets seguros ou upload validado em S3/R2).
- **Links sociais e bio curta do curador** (Instagram, YouTube, TikTok, link do grupo de Telegram/WhatsApp).
- **Preview OpenGraph dinâmico (`opengraph-image.tsx`):** Gera uma imagem bonita automaticamente quando alguém cola `seusite.com/u/setup-home-office-2026` no WhatsApp ou Instagram Stories (impacto gigantesco em cliques!).
- **Botão "Seguir vitrine / Receber alerta de queda nesta lista"** para capturar e-mails/Telegram de visitantes das vitrines!

---

## 6. Roadmap Priorizado das Próximas Etapas (Com Motivos)

### P0 — Antes do Primeiro Usuário Externo / Deploy em Produção
1. **Migrar banco de SQLite para PostgreSQL gerenciado (Neon / Supabase) + Upstash Redis:** SQLite trava em escritas concorrentes de múltiplos workers/acessos simultâneos; Redis torna o rate-limit realmente distribuído entre instâncias serverless.
2. **Ativar `NEXT_PUBLIC_APP_URL` em HTTPS real + segredos fortes de produção:** Destrava automaticamente os links rastreáveis `source=GROUP` na Central de Grupos e cookies `Secure`.
3. **Conectar provedor real de E-mail transacional (Resend / Postmark):** Para reset de senha (`/forgot-password`), alertas por e-mail e resumos periódicos reais.

### P1 — Coleta Real de Preços e Monetização
4. **Ativar APIs oficiais quando houver credenciais/orçamento:** OAuth2 Mercado Livre Developers, Amazon PA-API 5.0 (Creators API) e Shopee Open Platform API, alternando `USE_MOCK_SCRAPERS=false` gradualmente por marketplace.
5. **Integrar checkout real (Stripe / Mercado Pago / Asaas):** Conectar o botão de upgrade em `/security` ao checkout hospedado, aproveitando o endpoint `/api/webhooks/payments` (HMAC + idempotente) já pronto.
6. **OpenGraph dinâmico para `/u/[slug]` + Captura de leads na vitrine:** Aumenta drasticamente o CTR orgânico ao compartilhar vitrines no WhatsApp e redes sociais.

### P2 — Escala e Evolução para Modelo Híbrido (Multi-Afiliados)
7. **Multi-Tenancy para Plano `AGENCY` (se aprovado):** Adicionar `ownerUserId` em `AffiliateClickEvent` e `BroadcastChannelConfig` + tabela criptografada `UserAffiliateTags` para liberar o painel de Performance de Afiliados por criador.
8. **Fila assíncrona (BullMQ / Upstash QStash) para `check-prices`:** Escalabilidade segura acima de 100–10.000 produtos monitorados com retry exponencial e controle de cota por marketplace.
9. **Publicação da Extensão Chrome Web Store (taxa única US\$ 5):** Substitui a instalação manual em modo desenvolvedor por instalação em 1 clique no Chrome/Edge/Brave.


---

## 7. Revisão v5 — Auditoria Profunda de Segurança & Evolução Zero-Fricção (Execução Autônoma)

**Backup verificado criado antes das alterações:**  
`C:\Users\rafae\.gemini\antigravity\scratch\backups\radar-ofertas-v4-backup-20261213-130535.zip` (`164` arquivos, `399 KB`, SHA-256 `0922A03698F9D5B855181515139BFC9AB882CBC981D440B9EB4E13F74702301D`).  
*(Nota: conforme solicitado, o modelo híbrido multi-afiliados não foi abordado nesta etapa).*

### Novos Defeitos de Segurança Encontrados e Corrigidos (D16–D19)

| ID | Severidade | Vulnerabilidade / Lacuna Encontrada | Correção Aplicada (OWASP / LGPD) |
| :--- | :--- | :--- | :--- |
| **D16** | **Alta** | **OWASP API5:2023 (Cross-Tenant Tampering)** em `PATCH /api/products/[id]` e `POST /api/monitors`: qualquer usuário comum autenticado conseguia alterar `currentPriceReais` ou `title` de um `Product` compartilhado no catálogo global (ou alterar `customIcon` de produtos que não monitora). | Alteração de preço/título global restrita estritamente a `ADMIN` (com gravação em `AuditLog` de tentativas bloqueadas `PRODUCT_TAMPER_BLOCKED` + HTTP `403`). `customIcon` exige ser `ADMIN` ou monitorar ativamente o produto. `<CalibratePriceForm />` ocultado para não-admins. |
| **D17** | **Alta** | **OWASP ASVS V8.2.1 (Cache de Dados Privados):** rotas autenticadas (`/api/monitors`, `/api/lists`, `/security`, `/admin/*`) não enviavam `Cache-Control: private, no-store` nem `Vary: Cookie`. | `middleware.ts` agora aplica `Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0`, `Pragma: no-cache`, `Vary: Cookie`, `X-DNS-Prefetch-Control: off` e `Cross-Origin-Opener-Policy: same-origin` em todas as rotas privadas. |
| **D18** | **Média** | **Inflação artificial de `viewsCount` em `/u/[slug]`:** recarregar a página (F5) ou acesso de bots incrementava visualizações sem limite. | Deduplicação por `sha256(IP + wishlistId)` com janela de 60 minutos via rate-limiter + guarda anti-bot (`isAutomatedBotUserAgent`). |
| **D19** | **Média** | **Higiene de Sessões & Conformidade LGPD (Art. 18):** faltava revogação individual de sessão por dispositivo, limpeza automática de tokens expirados e exportação de dados pessoais. | Adicionada revogação individual (`DELETE /api/auth/sessions?sessionId=...` com anti-IDOR), limpeza automática de sessões/reset tokens expirados e endpoint `GET /api/auth/export-data` (rate-limited, sem `passwordHash`/`tokenHash`, auditado via `LGPD_DATA_EXPORTED`). |

### Novas Funcionalidades de Alta Aderência à Premissa Central (Redução de Fricção)

1. **Resolvedor Seguro Anti-SSRF de Links Encurtados (`src/lib/marketplaces/short-link-resolver.ts`):**
   - Expande automaticamente `amzn.to`, `a.co`, `shope.ee`, `br.shp.ee` e `meli.la` em `/api/products/preview`, `/api/monitors` e `/api/monitors/bulk` com timeout de 4s, máx. 4 saltos e validação estrita de cada `Location` contra a allowlist HTTPS oficial (bloqueando IPs privados/metadata cloud e domínios spoofed).
2. **Score Determinístico "Comprar Agora vs. Esperar" (0–100) (`src/lib/intelligence/buy-signal.ts`):**
   - Avalia proximidade da mínima histórica, desconto vs. média 30d, bônus de cupom elegível e veto absoluto contra falsas promoções (`score = 12`, `"Evitar"`), exibido em `/products/[id]` e nas vitrines `/u/[slug]`.
3. **Simulador de Carrinho no Hub de Cupons (`/coupons`):**
   - Campo **"Valor da compra (R\$)"** direto na barra de filtros: ordena todos os cupons automaticamente da maior para a menor economia real em Reais (`-R\$ X → Final R\$ Y`), respeitando pedido mínimo e teto de desconto (`maxDiscountCents`).
4. **OpenGraph Dinâmico em Vitrines (`src/app/u/[slug]/opengraph-image.tsx` + `generateMetadata`):**
   - Gera automaticamente imagem `1200x630` usando as cores personalizadas da vitrine, título, assinatura privada e menor preço ao compartilhar o link no WhatsApp/Instagram.
5. **Monitorar Vitrine Inteira em 1 Clique (`POST /api/lists/[id]/clone-monitors` + `CloneWishlistButton`):**
   - Permite a qualquer visitante logado em `/u/[slug]` adicionar todos os produtos da vitrine ao seu Radar com 1 clique (respeitando limites do plano e rate-limit).


---

## 8. Revisão v6 — Auditoria de Artefatos Brutos (STRIDE, Matriz RBAC/ABAC, `npm audit` & Prontidão PostgreSQL/Redis)

**Backup verificado + teste físico de restauração (Disaster Recovery):**  
`C:\Users\rafae\.gemini\antigravity\scratch\backups\radar-ofertas-v5-backup-20261213-155500.zip` (`171` arquivos restaurados em diretório isolado, `0` críticos ausentes, `416.2 KB`, SHA-256 `24F435253732D7E012BE442A67F8E6BDF6EF30B5B606A36C9384F8E6E6356A21`).

### 8.1 Threat Model STRIDE por Fronteira de Confiança

| Ameaça STRIDE | Fronteira | Controle Implementado & Evidência |
| :--- | :--- | :--- |
| **Spoofing** | Browser ↔ Auth / Cron / Webhooks | Sessões revogáveis (`Session.tokenHash` + cookie `HttpOnly`/`SameSite=Lax`), `safeCompareSecret()` constant-time em `CRON_SECRET`, `verifyHmacSha256Hex()` em `/api/webhooks/payments`. |
| **Tampering** | Usuário `FREE` ↔ Catálogo Global / Vitrines | `PATCH /api/products/[id]` e `POST /api/monitors` bloqueiam alteração global de preço/título para não-admins (`403` + `PRODUCT_TAMPER_BLOCKED`). Temas de vitrine validados por regex `#RRGGBB` estrito. |
| **Repudiation** | Ações Sensíveis ↔ `AuditLog` | `LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `SESSION_REVOKED_*`, `LGPD_DATA_EXPORTED`, `PRODUCT_TAMPER_BLOCKED`, `PRODUCT_PRICE_CALIBRATED`, `PLAN_UPDATED`, `WEBHOOK_CHANNEL_CREATED`. |
| **Information Disclosure** | Proxy/CDN ↔ Rotas Privadas & Respostas JSON | `Cache-Control: private, no-store` + `Vary: Cookie` em todas as rotas privadas; `authToken` cifrado (AES-256-GCM) e mascarado; zero `passwordHash`/`tokenHash` em APIs e export LGPD. |
| **Denial of Service** | Internet ↔ API / Rate-Limit / Zod / Links Curtos | Limite de payload `128 KB` (`413`) em `middleware.ts` e `64 KB` em webhooks; `rate-limit.ts` com eviction limitada (10k chaves) e timeout de 2.5s no Upstash Redis; timeout de 4s / máx. 4 saltos no resolvedor de links curtos. |
| **Elevation of Privilege** | `USER` ↔ Rotas `ADMIN` | `requireApiAdmin()` em 100% das rotas `/api/admin/**`, `POST/DELETE /api/compare`, `POST/DELETE /api/coupons`, e calibração global de catálogo. |

### 8.2 Matriz RBAC/ABAC das 29 Rotas `src/app/api/**`

| Rota | Métodos | Autorização | Controles Extras |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Público | `SELECT 1`, `no-store`, zero segredos |
| `/api/out/[productId]` | `GET` | Público | Rate-limit 45/5m IP, Anti-Bot, rewriter afiliado |
| `/api/auth/login`, `register`, `forgot-password`, `reset-password` | `POST` | Público | Rate-limit IP/e-mail, lockout 5 falhas, tokens hasheados |
| `/api/auth/logout`, `me`, `sessions`, `export-data` | `GET/PATCH/POST/DELETE` | `USER` (próprio) | Anti-IDOR por `userId`, LGPD Art. 18, `try/catch` JSON |
| `/api/monitors`, `/api/monitors/bulk`, `/api/monitors/[id]` | `GET/POST/PATCH/DELETE` | `USER` (próprio) | Entitlements plano, short-link anti-SSRF, anti-IDOR |
| `/api/products/preview` | `POST` | `USER` | Short-link anti-SSRF |
| `/api/products/[id]` | `GET/PATCH` | `GET`: `USER` / `PATCH`: `ADMIN` (preço/título) ou dono do monitor (`customIcon`) | OWASP API5 fechado + `AuditLog` |
| `/api/lists`, `/api/lists/[id]`, `items`, `clone-monitors` | `GET/POST/PATCH/DELETE` | `USER` (próprio; `clone` exige vitrine pública) | Limite `maxWishlists`, rate-limit, anti-CSS-injection |
| `/api/coupons` | `GET` / `POST` | `GET`: Público (CORS allowlist) / `POST`: `ADMIN` | Anti-Open-Redirect HTTPS em `affiliateLandingUrl` |
| `/api/coupons/[id]` | `DELETE` | `ADMIN` | Verificação existência (`404`) |
| `/api/coupons/[id]/vote` | `POST` | `USER` | `CouponVote @@unique([userId, couponId])` + rate-limit |
| `/api/compare` | `GET` / `POST,DELETE` | `GET`: `USER` / `POST,DELETE`: `ADMIN` | Validação min. 2 produtos |
| `/api/notifications` | `GET` | `USER` (próprio) / `ADMIN` (todos) | Escopo estrito por `userId` |
| `/api/admin/broadcasts`, `[id]`, `dispatch`, `channels` | `GET/POST/PATCH/DELETE` | `ADMIN` | AES-256-GCM `authToken`, SSRF guard, `try/catch` JSON |
| `/api/cron/check-prices`, `send-digests` | `GET` / `POST` | `GET`: `Bearer CRON_SECRET` / `POST`: Bearer ou `ADMIN` | `safeCompareSecret()` constant-time |
| `/api/webhooks/payments` | `POST` | HMAC-SHA256 | Limite `64 KB` (`413`), idempotência `WebhookEvent` |

### 8.3 Auditoria de Dependências (`npm audit --omit=dev`)
- **Executado contra o registro real em 13/12/2026:** reportou 7 vulnerabilidades transitivas (`1` moderate, `6` high):
  - `zod < 4.6.6` (`GHSA-mrhx-c7xc-m3w5` — exaustão de memória em coleções gigantes; correção exige major `zod@4`). **Mitigação imediata aplicada:** limite estrito de `128 KB` (`HTTP 413`) em `middleware.ts` + limites `.max()` em todos os arrays Zod.
  - `postcss <= 8.5.22` (embutido no `next@15`; correção exige major `next@16`). **Impacto prático:** baixo no runtime (PostCSS só roda no build de CSS interno, sem CSS fornecido por usuário). Planejar migração `Next 16 + Zod 4` no próximo ciclo com janela de testes dedicados.
  - `deepmerge-ts` / `effect` dentro de `@prisma/config` (CLI de build/migration, fora do runtime de API).

### 8.4 Runbook de Migração para PostgreSQL + Upstash Redis + HTTPS
- **Schema de produção validado:** `prisma/schema.postgresql.prisma` (`provider = "postgresql"`, `directUrl` para Neon/Supabase PgBouncer, `@db.Text` e índices compostos `DESC`), validado via `npm run db:validate:pg`.
- **Template de ambiente:** `.env.production.example` + `docker-compose.yml` com PostgreSQL 16 (bind `127.0.0.1:5432`) e Redis 7 (bind `127.0.0.1:6379`) com healthchecks.
- **Healthcheck operacional:** `GET /api/health` verifica `SELECT 1`, engine do banco e backend do rate-limiter (`redis` vs `memory`).
- **Passos para ativar em produção:**
  1. Configurar variáveis de `.env.production.example` na Vercel / VPS (incluindo `DATABASE_URL`, `DIRECT_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `NEXT_PUBLIC_APP_URL="https://..."`).
  2. Executar `npm run db:generate:pg && npm run db:push:pg` (ou `db:migrate:pg`).
  3. Validar `GET https://seudominio/api/health` → `{"status":"ok","database":"connected","dbEngine":"postgresql","rateLimiter":"redis"}`.


---

## 9. Revisão v7 & v8 — Atmospheric Glass Pastel, Minimalismo de Texto, Economia Real & Upload Seguro

### 9.1 Principais Mudanças Entregues
- **Identidade visual & Cores oficiais:**
  - Tema consolidado em **Atmospheric Glass Pastel & Neutro** (`#F6F4F0` com gradientes pastel `#C7D2FE`, `#E9D5FF`, `#FDE2E4`, `#D1FAE5`).
  - **Tags imunes a purge (`<MarketplaceTag />`):** cores oficiais inline para Mercado Livre (`#FFE600`/`#2D3277`), **Amazon Brasil em Azul Prime (`#146EB4` + texto branco)** e Shopee (`#EE4D2D` + texto branco), validadas no DOM real do Headless Chromium.
  - Banner da extensão mantido exclusivamente no Dashboard (removido de `/coupons` e demais páginas).
- **Dashboard (`Seu Dashboard`):**
  - Remoção do eyebrow superior, título maior, subtítulo direto e botões (`Simular queda`, `Importar em massa`, `Monitorar produto`) alinhados ao subtítulo.
  - Gráfico de evolução somente em **Área (R\$)**, sem contador `0/10`, com **dropdown de produtos usando miniaturas reais** (`<ProductThumbnail />`) e **ranking dinâmico no tooltip** conforme o mouse percorre as datas.
  - **KPIs reconstruídos:** `Economia real` calculada a partir dos cliques reais em `AffiliateClickEvent` (descontos de cupons + descontos reais aplicados); 4º card exibe os produtos do cliente **em promoção no momento** (com nomes curtos), deixando logs dedicados à aba de Alertas/Admin.
  - **Card de Melhor Preço Efetivo em Destaque:** quadrante preto (`#0C0E14`) com fontes brancas, animação de fogo (`Flame` + `.flame-active`) acionada no primeiro hover e botão CTA vermelho/laranja com gradiente animado (`.fire-cta-btn`).
  - **Dropdown de produto clicável por cartões:** removidos `Score de Compra` e `Vendedor & Canal`; exibidos 3 cards interativos (`Mínima & Média 30d` → abre gráfico 30d; `Estimativa Pix` → abre Pix+Cashback + parcelamento 10x Amazon / 12x ML e Shopee; `Ajustar regras de alerta` → abre formulário inline).
- **Comparador (`COMPARADOR DE PREÇOS`):**
  - Removidos eyebrow, subtítulo, agrupador manual, botão "Mudar visualização" e ícone de abrir página (o **nome do produto** agora é o link direto).
  - Switcher animado (`Cards` / `Tabela` / `Lista`) com indicador deslizante e transição suave.
  - Dropdown **`Produtos monitorados`** com miniaturas; produtos só ficam visíveis na tela quando adicionados pelo cliente, com seleção persistida em `User.compareSelectedIdsJson` entre logout e login.
- **Hub de Cupons (`HUB DE CUPONS`):**
  - Barra de pesquisa no topo (*"Qual cupom funciona no meu carrinho?"*) calculando desconto real em R\$ e valor faltante (`Faltam R\$ X para ativar`).
  - Filtros abaixo da busca em **dropdown** (lojas à esquerda + ícone de filtro à direita com filtros por intenção e **`Válido nos seus produtos`**).
  - Tickets físicos com picotes laterais reais, botão 1-clique **`Copiar + Ir à loja`** e sem selo comunitário.
- **Vitrine (`MINHAS VITRINES`, menu lateral `Vitrine`):**
  - Listas minimizadas por padrão com ícones miniatura (incluindo WhatsApp direto `wa.me`), dropdown de produtos com **drag-and-drop** (`WishlistItem.position`), renomear vitrine, `Descrição da vitrine` (placeholder explicativo) e `Sua assinatura (opcional)`.
  - Editor visual com switcher animado `Presets prontos` ↔ `Estúdio livre`, botões `X` (cancelar) e `Disquete` (salvar) ao lado do switcher, controles em dropdown, roda de cores HSV inline sem pop-ups, **5 presets de banner e 5 de cantos**, **preview Desktop e Mobile** lado a lado, e **upload seguro de imagem de fundo** (`POST /api/lists/[id]/background` com validação de *magic bytes* PNG/JPG/WEBP ≤ 2 MB + `GET /api/uploads/wishlists/[filename]` com `nosniff`, removendo entrada manual por URL).

---

## 10. Auditoria Read-Only de Arquivos de Instrução, Regras, Skills e Memória (Etapas 1 a 3 — Aguardando Aprovação)

> **Escopo real auditado (grounded):** apenas arquivos efetivamente legíveis dentro do workspace `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas`. Nenhum arquivo fora do acesso real foi presumido ou inventado, e **nenhum arquivo de regra/skill/config foi alterado** (Etapa 4 aguarda aprovação explícita).

### 10.1 Inventário Real (Grounded Inventory)

| Caminho Exato | Finalidade | Linhas Atuais |
| :--- | :--- | :---: |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\DESIGN.md` | Especificação oficial `@google/design.md` (tokens YAML de cor, tipografia, raios, espaçamento, motion e 34 componentes validados via `designmd lint`). | 414 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\docs\AUDITORIA_E_MELHORIAS.md` | Registro histórico de auditorias de arquitetura, segurança OWASP/STRIDE, decisões de produto e roadmap (v1–v8). | 253 *(antes desta seção)* |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\README.md` | Documentação principal de onboarding do repositório (stack, setup local, contas seed, módulos e scripts). | 37 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.agents\skills\modern-web-guidance\SKILL.md` | Skill local de performance Web (`content-visibility`, `@supports`, Core Web Vitals, `prefers-reduced-motion`). | 21 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.agents\skills\stitch-skills\SKILL.md` | Skill local de fluxo modular UI (`design-md`, `enhance-prompt`, `react-components`, `stitch-loop`). | 20 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.agents\skills\google-ai-era-visual-identity\SKILL.md` | Skill local com diretrizes da identidade visual Google AI Era (camadas de "energia", reconhecimento de marca e tipografia tabular). | 19 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.agents\skills\mcp-servers\SKILL.md` | Skill local com fronteiras arquiteturais MCP (`Resources`, `Tools`, `Prompts` e segurança RBAC/ABAC). | 19 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.agents\skills\design-md\SKILL.md` | Skill local de uso do CLI `@google/design.md` (`design:lint`, `design:export`, `designmd diff`). | 18 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\.stitch\SITE.md` | Mapa de rotas frontend e especificação dos 3 temas de prototipagem (`data-ui-theme`). | 16 |
| `C:\Users\rafae\.gemini\antigravity\scratch\radar-ofertas\extensions\radar-ofertas-coupons\README.md` | Instruções de carga unpacked da extensão Chrome/Edge Manifest V3. | 9 |

*(Arquivos de regras/memória globais fora do workspace, como `CLAUDE.md`, `.cursorrules`, `GEMINI.md` ou `MEMORY.md` na raiz do projeto, **não existem** neste repositório).*

### 10.2 Varredura de Deterioração & Conflitos (Rot & Conflict Scan)

1. **Contexto visual obsoleto em `.stitch/SITE.md` (Conflito Direto — Severidade Alta):**
   - Ainda documenta os 3 temas com seletor ao vivo `data-ui-theme` (`atmospheric-glass` fundo escuro `#0A0F1E`, `simple-web`, `deal-hunter`) e elementos removidos na v7/v8 (`Hero Melhor Preço Efetivo` no topo, `Gráfico Ranking 30d`, `agrupador visual Admin` no Comparador, `Score de Compra` no Dashboard). Hoje a aplicação usa exclusivamente **Atmospheric Glass Pastel & Neutro (`#F6F4F0`)**.
2. **Conflito de paleta oficial da Amazon Brasil entre `DESIGN.md`, `google-ai-era-visual-identity/SKILL.md` e o código v8 (Severidade Média):**
   - Na v8, a Amazon Brasil passou oficialmente para **Azul Prime (`#146EB4` fundo + `#FFFFFF` texto)** em todas as tags e tickets.
   - Porém `DESIGN.md` ainda declara `amazon-primary: "#FF9900"` / `chip-amazon: background #232F3E + text #FF9900`, e `google-ai-era-visual-identity/SKILL.md` (linha 15) cita `Amazon #146EB4/#FF9900`.
3. **Referências fantasmas a tokens CSS removidos `--ui-*` (Rot — Severidade Média):**
   - Tanto `.agents/skills/modern-web-guidance/SKILL.md` (linha 18) quanto `.agents/skills/stitch-skills/SKILL.md` (linha 18) instruem a usar `var(--ui-*)`, variáveis que pertenciam ao antigo seletor de 3 temas e já foram removidas de `src/app/globals.css`.
4. **Instruções duplicadas sobre `DESIGN.md` em 3 lugares (Duplicação — Severidade Baixa):**
   - O fluxo `ler DESIGN.md → rodar npm run design:lint → exportar tokens` está repetido quase literalmente em `.agents/skills/design-md/SKILL.md`, `.agents/skills/stitch-skills/SKILL.md` (item 1) e nas seções de overview de `DESIGN.md`.
5. **Contexto defasado em `google-ai-era-visual-identity/SKILL.md` e `extensions/radar-ofertas-coupons/README.md` (Rot — Severidade Baixa):**
   - `google-ai-era-visual-identity/SKILL.md` (linha 12) ainda cita *Melhor Preço Efetivo Agora* e *Score de Compra 0–100* como âncoras ativas do Dashboard; `extensions/.../README.md` (linha 9) ainda referencia o tema antigo **Graphite & Solar Coral**.
6. **`README.md` desatualizado frente ao estado v8 (Rot — Severidade Média):**
   - Cobre apenas o MVP v1 (não documenta Comparador, Hub de Cupons, Vitrines `/lists` & `/u/[slug]`, upload seguro de fundos, `schema.postgresql.prisma`, `design:lint` nem a extensão Chrome).
7. **`mcp-servers/SKILL.md` é especulativo/futuro para o estado atual do repo (Escopo — Severidade Baixa):**
   - Nenhum servidor MCP existe dentro do código do Radar de Ofertas ainda; a skill funciona como referência arquitetural opcional sob demanda.

### 10.3 Plano de Refatoração (Refactor Blueprint — Aguardando Sign-off)

Separação recomendada por camada:
- **Regras globais de comportamento (fora do repo / nível agente):** manter enxuto apenas convenções de resposta, segurança e ambiente.
- **Documentação do repositório (`README.md`, `DESIGN.md`, `docs/AUDITORIA_E_MELHORIAS.md`):** fonte única da verdade para setup, tokens visuais reais e trilha de auditoria.
- **Skills sob demanda (`.agents/skills/*/SKILL.md`):** procedimentos acionáveis sem duplicação nem contexto histórico obsoleto.

| Item / Arquivo | Camada Alvo | Ação | Motivo (1 linha) |
| :--- | :--- | :---: | :--- |
| `DESIGN.md` | Doc do Repo | **Keep** *(atualizar `chip-amazon` para `#146EB4`/`#FFFFFF`)* | Fonte única de tokens validada por `designmd lint`; falta apenas alinhar Amazon Azul Prime. |
| `docs/AUDITORIA_E_MELHORIAS.md` | Doc do Repo | **Keep** | Trilha auditável contínua de decisões, segurança OWASP/STRIDE e histórico v1–v8. |
| `README.md` | Doc do Repo | **Keep** *(atualizar para v8)* | Onboarding essencial do projeto, mas precisa refletir módulos v2–v8 e scripts PostgreSQL/`design:lint`. |
| `.agents/skills/design-md/SKILL.md` | Skill sob demanda | **Keep** | Skill curta e objetiva para operar o CLI `@google/design.md`. |
| `.agents/skills/stitch-skills/SKILL.md` | Skill sob demanda | **Merge** *(referenciar `design-md` e remover `--ui-*`)* | Elimina duplicação do fluxo `design-md` e remove referência obsoleta a variáveis `--ui-*`. |
| `.agents/skills/modern-web-guidance/SKILL.md` | Skill sob demanda | **Prune** *(remover `var(--ui-*)`)* | Diretrizes de performance continuam válidas, mas o trecho de `--ui-*` está defasado. |
| `.agents/skills/google-ai-era-visual-identity/SKILL.md` | Skill sob demanda | **Merge** *(fundir princípios úteis em `DESIGN.md` ou enxugar)* | Parte das âncoras citadas (Score no Dashboard, Amazon laranja) já mudou; evita drift futuro. |
| `.stitch/SITE.md` | Doc do Repo | **Prune** *(reescrever ou remover temas antigos)* | Contradiz diretamente o tema atual Pastel Atmospheric Glass e as rotas simplificadas da v8. |
| `.agents/skills/mcp-servers/SKILL.md` | Skill sob demanda | **Archive** | Não há servidor MCP no repositório atualmente; arquivar até iniciar o ciclo de exposição MCP. |
| `extensions/radar-ofertas-coupons/README.md` | Doc do Repo | **Keep** *(atualizar referência visual)* | Guia prático da extensão unpacked; basta atualizar menção ao tema antigo Graphite & Solar Coral. |

> **Status da Etapa 4 (Safe Execution):** **PAUSADA aguardando sua aprovação.** Nenhuma alteração foi feita nos arquivos de skill/config acima. Caso aprove total ou parcialmente o blueprint, farei backup individual antes de aplicar e reportarei o delta exato de linhas/bytes antes e depois.
