import { getEnvConfig } from "@/lib/env";
import type { MarketplaceId } from "@/lib/marketplaces/types";
import { normalizeProductUrl } from "@/lib/marketplaces/url-parser";

export interface AffiliateRewriteResult {
  marketplace: MarketplaceId;
  cleanUrl: string;
  affiliateUrl: string;
  appliedTag: string | null;
}

export interface AffiliateConfigOverride {
  amazonTag?: string;
  mercadoLivreMattTool?: string;
  mercadoLivreMattWord?: string;
  shopeeAffiliateId?: string;
  shopeeSubId?: string;
}

/**
 * Motor centralizado de reescrita de links de afiliado.
 * Sempre remove parâmetros antigos via normalizeProductUrl antes de injetar nossas tags.
 */
export function rewriteToAffiliateUrl(
  rawOrCanonicalUrl: string,
  override?: AffiliateConfigOverride
): AffiliateRewriteResult {
  const normalized = normalizeProductUrl(rawOrCanonicalUrl);
  const envAffiliates = getEnvConfig().affiliates;

  const config = {
    amazonTag: (override?.amazonTag ?? envAffiliates.amazonTag).trim(),
    mercadoLivreMattTool: (
      override?.mercadoLivreMattTool ?? envAffiliates.mercadoLivreMattTool
    ).trim(),
    mercadoLivreMattWord: (
      override?.mercadoLivreMattWord ?? envAffiliates.mercadoLivreMattWord
    ).trim(),
    shopeeAffiliateId: (
      override?.shopeeAffiliateId ?? envAffiliates.shopeeAffiliateId
    ).trim(),
    shopeeSubId: (override?.shopeeSubId ?? envAffiliates.shopeeSubId).trim(),
  };

  const url = new URL(normalized.canonicalUrl);
  let appliedTag: string | null = null;

  switch (normalized.marketplace) {
    case "AMAZON": {
      if (config.amazonTag) {
        url.searchParams.set("tag", config.amazonTag);
        appliedTag = config.amazonTag;
      }
      break;
    }
    case "MERCADO_LIVRE": {
      if (config.mercadoLivreMattTool) {
        url.searchParams.set("matt_tool", config.mercadoLivreMattTool);
        appliedTag = config.mercadoLivreMattTool;
      }
      if (config.mercadoLivreMattWord) {
        url.searchParams.set("matt_word", config.mercadoLivreMattWord);
        appliedTag = appliedTag
          ? `${appliedTag}:${config.mercadoLivreMattWord}`
          : config.mercadoLivreMattWord;
      }
      break;
    }
    case "SHOPEE": {
      if (config.shopeeAffiliateId) {
        url.searchParams.set("af_siteid", "0");
        url.searchParams.set("pid", "affiliates");
        url.searchParams.set("c", config.shopeeAffiliateId);
        if (config.shopeeSubId) {
          url.searchParams.set("sub_id", config.shopeeSubId);
        }
        appliedTag = config.shopeeAffiliateId;
      }
      break;
    }
  }

  return {
    marketplace: normalized.marketplace,
    cleanUrl: normalized.canonicalUrl,
    affiliateUrl: url.toString(),
    appliedTag,
  };
}

/**
 * Monta a URL padrão da página de cupons do marketplace anexando parâmetros
 * de afiliado somente quando configurados (nunca gera parâmetros vazios ou fictícios em produção).
 */
export function buildMarketplaceCouponsLandingUrl(marketplace: string): string {
  const aff = getEnvConfig().affiliates;

  if (marketplace === "AMAZON") {
    const url = new URL("https://www.amazon.com.br/gp/goldbox");
    if (aff.amazonTag) {
      url.searchParams.set("tag", aff.amazonTag);
    }
    return url.toString();
  }

  if (marketplace === "MERCADO_LIVRE") {
    const url = new URL("https://www.mercadolivre.com.br/cupons");
    if (aff.mercadoLivreMattTool) {
      url.searchParams.set("matt_tool", aff.mercadoLivreMattTool);
    }
    if (aff.mercadoLivreMattWord) {
      url.searchParams.set("matt_word", aff.mercadoLivreMattWord);
    }
    return url.toString();
  }

  const url = new URL("https://shopee.com.br/m/cupom-de-desconto");
  if (aff.shopeeAffiliateId) {
    url.searchParams.set("af_siteid", "0");
    url.searchParams.set("pid", "affiliates");
    url.searchParams.set("c", aff.shopeeAffiliateId);
    if (aff.shopeeSubId) {
      url.searchParams.set("sub_id", aff.shopeeSubId);
    }
  }
  return url.toString();
}
