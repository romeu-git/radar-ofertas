import type {
  MarketplaceAdapter,
  NormalizedProductUrl,
  ProductMetadata,
} from "@/lib/marketplaces/types";
import {
  detectMarketplaceFromUrl,
  normalizeShopeeUrl,
} from "@/lib/marketplaces/url-parser";

/**
 * Adapter preparado para Shopee Open Platform Affiliate GraphQL API.
 * Quando USE_MOCK_SCRAPERS=true (padrão do MVP), o Registry utiliza MockMarketplaceAdapter.
 */
export class ShopeeAdapter implements MarketplaceAdapter {
  readonly marketplace = "SHOPEE" as const;
  readonly isMock = false;

  canHandle(url: string): boolean {
    return detectMarketplaceFromUrl(url) === "SHOPEE";
  }

  normalizeUrl(url: string): NormalizedProductUrl {
    return normalizeShopeeUrl(url);
  }

  async fetchProduct(
    normalized: NormalizedProductUrl
  ): Promise<ProductMetadata> {
    throw new Error(
      `ShopeeAdapter requer credenciais da Shopee Affiliate Open API (SHOPEE_APP_ID / SECRET) para consultar ${normalized.externalId}. Mantenha USE_MOCK_SCRAPERS=true no MVP.`
    );
  }
}
