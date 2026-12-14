import type {
  FetchProductContext,
  MarketplaceAdapter,
  MarketplaceId,
  NormalizedProductUrl,
  ProductMetadata,
} from "@/lib/marketplaces/types";
import {
  detectMarketplaceFromUrl,
  normalizeProductUrl,
} from "@/lib/marketplaces/url-parser";

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function extractReadableTitleFromUrl(url: string, marketplace: MarketplaceId, externalId: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname
      .split("/")
      .map((s) => decodeURIComponent(s))
      .filter(Boolean);

    // Tenta capturar slug legível na URL
    const candidate = segments.find(
      (s) =>
        s.length > 8 &&
        !/^dp$/i.test(s) &&
        !/^gp$/i.test(s) &&
        !/^product$/i.test(s) &&
        !/^p$/i.test(s) &&
        !/^MLB-?\d+$/i.test(s) &&
        !/^[A-Z0-9]{10}$/i.test(s) &&
        !/^ref=/i.test(s)
    );

    if (candidate) {
      const cleaned = candidate
        .replace(/^MLB-?\d+-?/i, "")
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();

      if (cleaned.length >= 6) {
        return cleaned
          .split(" ")
          .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
          .join(" ")
          .slice(0, 110);
      }
    }
  } catch {
    // fallback abaixo
  }

  const catalogs: Record<MarketplaceId, string[]> = {
    MERCADO_LIVRE: [
      "Smart TV 4K 50\" UHD Crystal HDR Wi-Fi",
      "Aspirador Robô Inteligente 3 em 1 Mapeamento Laser",
      "Monitor Gamer 27\" IPS 165Hz 1ms Full HD",
    ],
    AMAZON: [
      "Mouse Sem Fio Logitech MX Master 3S Silencioso USB-C",
      "Cafeteira Expresso Automática 15 Bar Inox",
      "SSD NVMe M.2 1TB Leitura 3500MB/s",
    ],
    SHOPEE: [
      "Smartwatch AMOLED GPS Chamadas Bluetooth 5ATM",
      "Carregador GaN 65W Turbo 3 Portas USB-C PD",
      "Hub USB-C 7 em 1 HDMI 4K Ethernet Gigabit",
    ],
  };

  const list = catalogs[marketplace];
  const idx = hashString(externalId) % list.length;
  return `${list[idx]} (${externalId})`;
}

const DEFAULT_SELLERS: Record<MarketplaceId, string[]> = {
  MERCADO_LIVRE: ["Mercado Livre Oficial", "TechStore Full", "Loja Certificada ML"],
  AMAZON: ["Amazon.com.br", "Loja Oficial Prime", "Tech Distribuidora BR"],
  SHOPEE: ["Shopee Oficial Mall", "Eletrônicos Express BR", "Top Seller Shopee"],
};

const DEFAULT_IMAGES: Record<MarketplaceId, string> = {
  MERCADO_LIVRE: "/products/default.svg",
  AMAZON: "/products/default.svg",
  SHOPEE: "/products/default.svg",
};

export class MockMarketplaceAdapter implements MarketplaceAdapter {
  readonly marketplace: MarketplaceId;
  readonly isMock = true;

  constructor(marketplace: MarketplaceId) {
    this.marketplace = marketplace;
  }

  canHandle(url: string): boolean {
    return detectMarketplaceFromUrl(url) === this.marketplace;
  }

  normalizeUrl(url: string): NormalizedProductUrl {
    const normalized = normalizeProductUrl(url);
    if (normalized.marketplace !== this.marketplace) {
      throw new Error(
        `URL pertence a ${normalized.marketplace}, não a ${this.marketplace}`
      );
    }
    return normalized;
  }

  async fetchProduct(
    normalized: NormalizedProductUrl,
    context?: FetchProductContext
  ): Promise<ProductMetadata> {
    const seed = hashString(`${normalized.marketplace}:${normalized.externalId}`);
    const mode = context?.simulationMode ?? "NONE";

    // Preço base determinístico quando é um produto novo
    const fallbackBaseCents = (149 + (seed % 18) * 65) * 100 + 90;
    const prevPrice = context?.previousPriceCents ?? fallbackBaseCents;
    let nextPrice = prevPrice;
    let nextOriginal: number | null =
      context?.previousOriginalPriceCents ?? Math.round(prevPrice * 1.18);
    let inStock = true;

    if (mode === "FORCE_DROP") {
      // Simula queda real forte entre 16% e 26%
      const dropFactor = 0.74 + ((seed % 11) / 100);
      nextPrice = Math.max(1990, Math.round((prevPrice * dropFactor) / 100) * 100 + 90);
      nextOriginal = Math.max(prevPrice, nextOriginal ?? prevPrice);
    } else if (mode === "FAKE_PROMO") {
      // Simula "metade do dobro": infla originalPrice em +45% e sobe levemente o preço real
      nextPrice = Math.round((prevPrice * 1.03) / 100) * 100 + 90;
      nextOriginal = Math.round((prevPrice * 1.48) / 100) * 100 + 90;
    } else if (mode === "SIMULATE_OUT_OF_STOCK") {
      inStock = false;
    } else if (mode === "SIMULATE_RESTOCK") {
      inStock = true;
    } else if (mode === "REALISTIC_JITTER" && context?.previousPriceCents) {
      // Variação realista entre -6% e +4%
      const deltaPercent = (Math.random() * 10 - 6) / 100;
      nextPrice = Math.max(
        1990,
        Math.round((prevPrice * (1 + deltaPercent)) / 100) * 100 + 90
      );
      if (nextOriginal && nextOriginal < nextPrice) {
        nextOriginal = Math.round(nextPrice * 1.12);
      }
      // 3% de chance de ficar temporariamente sem estoque
      inStock = Math.random() > 0.03;
    }

    const sellers = DEFAULT_SELLERS[this.marketplace];
    const sellerName =
      context?.existingSellerName ?? sellers[seed % sellers.length];

    return {
      marketplace: this.marketplace,
      externalId: normalized.externalId,
      canonicalUrl: normalized.canonicalUrl,
      title:
        context?.existingTitle ??
        extractReadableTitleFromUrl(
          normalized.originalUrl,
          this.marketplace,
          normalized.externalId
        ),
      imageUrl: context?.existingImageUrl ?? DEFAULT_IMAGES[this.marketplace],
      priceCents: nextPrice,
      originalPriceCents: nextOriginal,
      inStock,
      sellerName,
      priceSource: "MOCK",
      checkedAt: new Date(),
    };
  }
}
