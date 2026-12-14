# Radar de Ofertas — Monitoramento de Preços & Afiliados BR (MVP)

Plataforma Full-Stack para monitoramento de preços em **Mercado Livre**, **Amazon Brasil** e **Shopee**, com linha do tempo interativa, detecção automática de **"Falsa Promoção"**, motor centralizado de reescrita de links de afiliado, alertas com trava anti-spam (cooldown) e **Central de Grupos** (WhatsApp & Telegram Broadcast).

## Stack
- **Framework:** Next.js 15 (App Router + TypeScript)
- **UI & Gráficos:** Tailwind CSS, componentes padrão shadcn/ui (Radix UI), Recharts, Lucide Icons, Sonner
- **Banco de Dados:** Prisma ORM + SQLite local (100% portável para PostgreSQL)
- **Validação & Testes:** Zod, Vitest

## Como Rodar Localmente

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Acesse `http://localhost:3000`.

### Contas Pré-Populadas (Seed)
- **Admin:** `admin@radarofertas.com.br` / `admin123` (acesso completo ao Dashboard, Worker/Simulador e Central de Grupos)
- **Demo:** `demo@radarofertas.com.br` / `demo123`

## Principais Módulos
- **Parsers e Adapters de Marketplace:** `src/lib/marketplaces/` (`MercadoLivreAdapter`, `AmazonAdapter`, `ShopeeAdapter` e `MockMarketplaceAdapter` controlado por `USE_MOCK_SCRAPERS=true`).
- **Motor de Afiliados:** `src/lib/affiliates/rewriter.ts` + redirecionador com contagem de cliques `/api/out/[productId]`.
- **Inteligência de Preços & Detector de Falsa Promoção:** `src/lib/intelligence/price-analytics.ts`.
- **Notificações & Cooldown Anti-Spam:** `src/lib/notifications/` (`TelegramChannel`, `EmailChannel`, `WhatsAppChannel` + `cooldown.ts`).
- **Worker de Verificação:** `POST /api/cron/check-prices` (protegido por `Authorization: Bearer <CRON_SECRET>` ou sessão `ADMIN`) + painel manual em `/admin`.
- **Central de Grupos:** `/admin/groups` com preview de post formatado, cupons, cadastro manual e disparo via webhooks (Telegram Bot API, Evolution API e WhatsApp Cloud API).

## Scripts
- `npm test` — Executa testes unitários (parsers de URL, reescrita de afiliados, detector de falsa promoção e cooldown/restrição de resumos).
- `npm run lint` — Validação ESLint.
- `npm run build` — Build de produção Next.js.
