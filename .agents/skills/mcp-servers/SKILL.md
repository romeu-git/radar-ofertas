---
name: mcp-servers
source: https://github.com/modelcontextprotocol/servers
description: Model Context Protocol (MCP) architectural guidelines for clean Client-Host-Server boundaries and structured Tools, Resources, and Prompts exposure.
---

# MCP Servers Architecture (`modelcontextprotocol/servers`)

Use MCP architectural boundaries when designing how **Radar de Ofertas** exposes data and actions cleanly to both the frontend and future AI agents:

1. **Strict Primitive Separation:**
   - **Resources (Read-only nouns):** Catalog intelligence, price history snapshots, active verified coupons, and public showcases (`radar://products/{id}`, `radar://coupons/active`, `radar://wishlists/{slug}`).
   - **Tools (Explicit verbs/actions):** `preview_product_url`, `compare_effective_price`, `simulate_pix_vs_installments`, `find_best_coupon_for_cart` — always Zod-validated and deterministic.
   - **Prompts (Guided workflows):** Reusable deal-curation and price-audit templates.
2. **Security Boundary Discipline:**
   - Never expose raw secrets (`AUTH_SECRET`, `ENCRYPTION_KEY`, `passwordHash`, `tokenHash`) or cross-tenant records through read resources or tool responses.
   - Mirror the exact RBAC/ABAC authorization matrix (`docs/AUDITORIA_E_MELHORIAS.md` §8.2) if exposing an authenticated MCP endpoint in future cycles.
3. **Frontend & API Alignment:**
   - Designing API routes around clean, predictable Resource/Tool shapes keeps the Next.js frontend decoupled, testable, and instantly ready to plug into an MCP server without rewriting business logic.
