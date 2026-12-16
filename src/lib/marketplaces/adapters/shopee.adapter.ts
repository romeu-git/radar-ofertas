import type {
  MarketplaceAdapter,
  NormalizedProductUrl,
  ProductMetadata,
} from "@/lib/marketplaces/types";
import {
  MarketplaceComingSoonError,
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

  async fetchProduct(): Promise<ProductMetadata> {
    throw new MarketplaceComingSoonError("SHOPEE");
  }
}
