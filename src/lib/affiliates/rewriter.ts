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
    amazonTag: override?.amazonTag ?? envAffiliates.amazonTag,
    mercadoLivreMattTool:
      override?.mercadoLivreMattTool ?? envAffiliates.mercadoLivreMattTool,
    mercadoLivreMattWord:
      override?.mercadoLivreMattWord ?? envAffiliates.mercadoLivreMattWord,
    shopeeAffiliateId:
      override?.shopeeAffiliateId ?? envAffiliates.shopeeAffiliateId,
    shopeeSubId: override?.shopeeSubId ?? envAffiliates.shopeeSubId,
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
