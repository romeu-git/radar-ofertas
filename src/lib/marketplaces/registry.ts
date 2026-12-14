import { getEnvConfig } from "@/lib/env";
import type { MarketplaceAdapter, MarketplaceId } from "@/lib/marketplaces/types";
import { MercadoLivreAdapter } from "@/lib/marketplaces/adapters/mercado-livre.adapter";
import { AmazonAdapter } from "@/lib/marketplaces/adapters/amazon.adapter";
import { ShopeeAdapter } from "@/lib/marketplaces/adapters/shopee.adapter";
import { MockMarketplaceAdapter } from "@/lib/marketplaces/adapters/mock.adapter";
import { normalizeProductUrl } from "@/lib/marketplaces/url-parser";

export function getMarketplaceAdapter(
  marketplace: MarketplaceId,
  forceMock?: boolean
): MarketplaceAdapter {
  const useMock = forceMock ?? getEnvConfig().useMockScrapers;

  if (useMock) {
    return new MockMarketplaceAdapter(marketplace);
  }

  switch (marketplace) {
    case "MERCADO_LIVRE":
      return new MercadoLivreAdapter();
    case "AMAZON":
      return new AmazonAdapter();
    case "SHOPEE":
      return new ShopeeAdapter();
  }
}

export function resolveAdapterForUrl(url: string, forceMock?: boolean) {
  const normalized = normalizeProductUrl(url);
  const adapter = getMarketplaceAdapter(normalized.marketplace, forceMock);
  return { normalized, adapter };
}
