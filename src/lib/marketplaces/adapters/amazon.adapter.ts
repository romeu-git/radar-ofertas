import type {
  MarketplaceAdapter,
  NormalizedProductUrl,
  ProductMetadata,
} from "@/lib/marketplaces/types";
import {
  detectMarketplaceFromUrl,
  normalizeAmazonUrl,
} from "@/lib/marketplaces/url-parser";

/**
 * Adapter preparado para integração com Amazon PA-API 5.0 / Creators API.
 * Quando USE_MOCK_SCRAPERS=true (padrão do MVP), o Registry utiliza MockMarketplaceAdapter.
 */
export class AmazonAdapter implements MarketplaceAdapter {
  readonly marketplace = "AMAZON" as const;
  readonly isMock = false;

  canHandle(url: string): boolean {
    return detectMarketplaceFromUrl(url) === "AMAZON";
  }

  normalizeUrl(url: string): NormalizedProductUrl {
    return normalizeAmazonUrl(url);
  }

  async fetchProduct(
    normalized: NormalizedProductUrl
  ): Promise<ProductMetadata> {
    throw new Error(
      `AmazonAdapter requer credenciais PA-API 5.0 (AMAZON_PAAPI_ACCESS_KEY / SECRET) para consultar ASIN ${normalized.externalId}. Mantenha USE_MOCK_SCRAPERS=true no MVP.`
    );
  }
}
