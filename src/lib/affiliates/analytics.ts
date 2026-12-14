export type AffiliateClickSource =
  | "DASHBOARD"
  | "COMPARE"
  | "COUPON"
  | "WISHLIST"
  | "GROUP"
  | "PRODUCT_DETAIL"
  | "DIRECT";

const VALID_SOURCES = new Set<string>([
  "DASHBOARD",
  "COMPARE",
  "COUPON",
  "WISHLIST",
  "GROUP",
  "PRODUCT_DETAIL",
  "DIRECT",
]);

/**
 * Taxas médias conservadoras de comissão de afiliados no Brasil (referência MVP).
 * Podem ser sobrescritas futuramente por categoria/parceiro.
 */
export const MARKETPLACE_COMMISSION_RATE: Record<string, number> = {
  MERCADO_LIVRE: 0.06, // 6%
  AMAZON: 0.08, // 8%
  SHOPEE: 0.05, // 5%
};

export const ESTIMATED_CONVERSION_RATE = 0.04; // 4% taxa média de conversão de clique qualificado

export const CLICK_SOURCE_LABELS: Record<AffiliateClickSource, string> = {
  DASHBOARD: "Dashboard",
  COMPARE: "Comparador",
  COUPON: "Hub de Cupons",
  WISHLIST: "Vitrine / Lista Pública",
  GROUP: "Central de Grupos",
  PRODUCT_DETAIL: "Página do Produto",
  DIRECT: "Acesso Direto",
};

export function normalizeClickSource(raw: string | null | undefined): AffiliateClickSource {
  const upper = raw?.trim().toUpperCase() ?? "";
  if (VALID_SOURCES.has(upper)) {
    return upper as AffiliateClickSource;
  }
  return "DIRECT";
}

export function estimateCommissionCents(
  marketplace: string,
  priceCents: number
): number {
  if (!Number.isFinite(priceCents) || priceCents <= 0) return 0;
  const rate = MARKETPLACE_COMMISSION_RATE[marketplace] ?? 0.05;
  return Math.round(priceCents * rate);
}

export function slugifyWishlistTitle(title: string): string {
  const base = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return base || "minha-vitrine";
}
