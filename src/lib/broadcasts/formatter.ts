import { formatBRL, getMarketplaceMeta } from "@/lib/utils";
import { getEnvConfig } from "@/lib/env";

export interface FormatBroadcastInput {
  marketplace: string;
  title: string;
  originalPriceCents: number;
  promoPriceCents: number;
  discountPercent: number;
  couponCode?: string | null;
  affiliateUrl: string;
  productId?: string | null;
  isHistoricalLow?: boolean;
}

/**
 * Quando a plataforma estiver publicada em HTTPS (NEXT_PUBLIC_APP_URL público),
 * gera link rastreável `/api/out/[productId]?source=GROUP` para mensurar exatamente
 * os cliques vindos dos grupos de WhatsApp/Telegram em `/admin/analytics`.
 * Em ambiente local (http://localhost), mantém o link direto de afiliado para evitar URLs inalcançáveis.
 */
export function resolveGroupBroadcastUrl(input: {
  productId?: string | null;
  affiliateUrl: string;
  couponCode?: string | null;
  appUrlOverride?: string;
}): string {
  const baseUrl = (input.appUrlOverride ?? getEnvConfig().appUrl).trim();
  const isPublicHttps =
    baseUrl.startsWith("https://") &&
    !baseUrl.includes("localhost") &&
    !baseUrl.includes("127.0.0.1");

  if (input.productId && isPublicHttps) {
    const cleanBase = baseUrl.replace(/\/+$/, "");
    const params = new URLSearchParams({ source: "GROUP" });
    if (input.couponCode && input.couponCode.trim()) {
      params.set("coupon", input.couponCode.trim().toUpperCase());
    }
    return `${cleanBase}/api/out/${input.productId}?${params.toString()}`;
  }

  return input.affiliateUrl;
}

export function formatBroadcastPost(input: FormatBroadcastInput): string {
  const mkt = getMarketplaceMeta(input.marketplace).label.toUpperCase();
  const header = input.isHistoricalLow
    ? `🔥 *MENOR PREÇO HISTÓRICO — ${mkt}*`
    : `⚡ *OFERTA IMPERDÍVEL — ${mkt}*`;

  const lines = [
    header,
    "",
    `📦 ${input.title}`,
    "",
    `💸 De: ~${formatBRL(input.originalPriceCents)}~`,
    `✅ *Por: ${formatBRL(input.promoPriceCents)}* (-${Math.round(input.discountPercent)}% OFF)`,
  ];

  if (input.couponCode && input.couponCode.trim().length > 0) {
    lines.push(`🎟️ Cupom: \`${input.couponCode.trim().toUpperCase()}\``);
  }

  const targetLink = resolveGroupBroadcastUrl({
    productId: input.productId,
    affiliateUrl: input.affiliateUrl,
    couponCode: input.couponCode,
  });

  lines.push("", `🛒 Garanta aqui: ${targetLink}`);

  return lines.join("\n");
}
