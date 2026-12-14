export type MarketplaceId = "MERCADO_LIVRE" | "AMAZON" | "SHOPEE";

export type PriceSource = "LIVE_API" | "MOCK" | "MANUAL";

export type SimulationMode =
  | "NONE"
  | "REALISTIC_JITTER"
  | "FORCE_DROP"
  | "FAKE_PROMO"
  | "SIMULATE_OUT_OF_STOCK"
  | "SIMULATE_RESTOCK";

export interface NormalizedProductUrl {
  marketplace: MarketplaceId;
  externalId: string;
  /** Em Mercado Livre distingue produto de catálogo (/p/MLB...) de anúncio individual (/MLB-...) */
  resourceType?: "CATALOG" | "ITEM";
  canonicalUrl: string;
  originalUrl: string;
  strippedParams: string[];
}

export interface ProductMetadata {
  marketplace: MarketplaceId;
  externalId: string;
  canonicalUrl: string;
  title: string;
  imageUrl: string | null;
  priceCents: number;
  originalPriceCents: number | null;
  inStock: boolean;
  sellerName: string | null;
  priceSource: PriceSource;
  checkedAt: Date;
}

export interface FetchProductContext {
  existingTitle?: string;
  existingImageUrl?: string | null;
  existingSellerName?: string | null;
  previousPriceCents?: number;
  previousOriginalPriceCents?: number | null;
  simulationMode?: SimulationMode;
}

export interface MarketplaceAdapter {
  readonly marketplace: MarketplaceId;
  readonly isMock: boolean;

  canHandle(url: string): boolean;
  normalizeUrl(url: string): NormalizedProductUrl;
  fetchProduct(
    normalized: NormalizedProductUrl,
    context?: FetchProductContext
  ): Promise<ProductMetadata>;
}
