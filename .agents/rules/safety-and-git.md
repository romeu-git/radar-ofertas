---
trigger: always_on
description: Regras inegociáveis de Git, segurança, privacidade e aprovação humana antes de qualquer mudança ir para produção.
---

# Segurança, Git e Aprovação Humana

## 1. Proteção da Branch `main` e Produção (Vercel)
- **NUNCA** faça commit ou `git push` direto na branch `main` (a `main` publica automaticamente na Vercel).
- Toda correção, refatoração ou melhoria de UI deve ser feita em uma **branch separada** com nome descritivo (`fix/...`, `feat/...`, `ui/...`).
- **NADA vai para a `main` ou produção sem o "OK" explícito do fundador** após ver um resumo claro e não-técnico do que mudou.

## 2. Segurança de Credenciais e Dados
- **NUNCA** imprima no chat, em logs ou em commits valores de `.env`, connection strings (`DATABASE_URL`, `DIRECT_URL`), tokens OAuth, `AUTH_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET` ou chaves de API.
- **NUNCA** deixe `admin@radarofertas.com.br` com senha fraca (`admin123`) nem botão de login automático de Admin em produção pública.
- **NUNCA** permita fallback silencioso para tags de afiliado fictícias quando `NODE_ENV === "production"`.
- **NUNCA** remova ou afrouxe validações de segurança existentes (anti-SSRF, anti-open-redirect, CSRF, CSP, rate-limit, sessões revogáveis). Ao adicionar novos endpoints ou chamadas `fetch` externas, sempre valide domínios, use timeout (`AbortController`) e bloqueie redirecionamentos inseguros (`redirect: "error"` ou validação hop-a-hop).

## 3. Compliance de Afiliados
- **NUNCA** implemente web scraping de HTML da Amazon, Mercado Livre ou Shopee. Use exclusivamente APIs oficiais autenticadas.
- Sempre exiba aviso claro de participação em programa de afiliados e a data/hora real da última verificação de preço (`lastCheckedAt`) nas páginas públicas (`/u/[slug]`).

## 4. Ações Irreversíveis e Validação Obrigatória
- **NUNCA** delete arquivos do repositório, rode `DROP TABLE`/`TRUNCATE` ou altere dados de produção no Neon sem aprovação explícita.
- Antes de declarar uma tarefa pronta, execute no Windows (usando `npm.cmd`) e confirme exit `0`:
  - `npm.cmd run typecheck`
  - `npm.cmd run lint`
  - `npm.cmd run test`
  - `npm.cmd run build`
