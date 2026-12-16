import type { MarketplaceId, NormalizedProductUrl } from "@/lib/marketplaces/types";

export class UnsupportedMarketplaceUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsupportedMarketplaceUrlError";
  }
}

export class MarketplaceComingSoonError extends Error {
  readonly marketplace: MarketplaceId;
  readonly code = "MARKETPLACE_COMING_SOON";
  readonly statusCode = 422;

  constructor(marketplace: MarketplaceId, message?: string) {
    const label =
      marketplace === "AMAZON"
        ? "Amazon Brasil"
        : marketplace === "SHOPEE"
          ? "Shopee"
          : "Mercado Livre";
    super(
      message ??
        `Em breve! O monitoramento automático da ${label} estará disponível assim que a integração oficial for ativada. Por enquanto, utilize links do Mercado Livre.`
    );
    this.name = "MarketplaceComingSoonError";
    this.marketplace = marketplace;
  }
}

function safeParseUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  try {
    return new URL(trimmed);
  } catch {
    throw new UnsupportedMarketplaceUrlError(
      "URL inválida. Certifique-se de colar o link completo começando com https://"
    );
  }
}

export function detectMarketplaceFromUrl(rawUrl: string): MarketplaceId | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  if (
    host === "mercadolivre.com.br" ||
    host.endsWith(".mercadolivre.com.br") ||
    host === "mercadolivre.com" ||
    host.endsWith(".mercadolivre.com") ||
    host === "meli.la"
  ) {
    return "MERCADO_LIVRE";
  }

  if (
    host === "amazon.com.br" ||
    host.endsWith(".amazon.com.br") ||
    host === "amzn.to" ||
    host === "a.co"
  ) {
    return "AMAZON";
  }

  if (
    host === "shopee.com.br" ||
    host.endsWith(".shopee.com.br") ||
    host === "shope.ee" ||
    host === "br.shp.ee"
  ) {
    return "SHOPEE";
  }

  return null;
}

function extractStrippedParams(parsed: URL): string[] {
  const params = Array.from(parsed.searchParams.keys());
  if (parsed.hash && parsed.hash.length > 1) {
    const hashRaw = parsed.hash.slice(1);
    if (hashRaw.includes("=")) {
      const hashParams = new URLSearchParams(hashRaw);
      for (const key of hashParams.keys()) {
        if (!params.includes(key)) {
          params.push(key);
        }
      }
    } else {
      params.push("url_fragment");
    }
  }
  return params;
}

export function normalizeMercadoLivreUrl(rawUrl: string): NormalizedProductUrl {
  const parsed = safeParseUrl(rawUrl);
  if (
    parsed.hostname.toLowerCase() === "meli.la" ||
    /^\/sec\//i.test(parsed.pathname)
  ) {
    throw new UnsupportedMarketplaceUrlError(
      "Links encurtados do Mercado Livre (meli.la / mercadolivre.com/sec) precisam ser expandidos — cole a URL completa da página do produto (/p/MLB... ou /MLB-...)."
    );
  }
  const strippedParams = extractStrippedParams(parsed);

  // Formato catálogo: /p/MLB12345678
  const catalogMatch = parsed.pathname.match(/\/p\/(MLB\d{6,15})/i);
  if (catalogMatch) {
    const externalId = catalogMatch[1].toUpperCase();
    return {
      marketplace: "MERCADO_LIVRE",
      externalId,
      resourceType: "CATALOG",
      canonicalUrl: `https://www.mercadolivre.com.br/p/${externalId}`,
      originalUrl: rawUrl.trim(),
      strippedParams,
    };
  }

  // Formato anúncio: /MLB-3948271650-... ou /MLB3948271650
  const itemMatch = parsed.pathname.match(/MLB-?(\d{6,15})/i);
  if (itemMatch) {
    const digits = itemMatch[1];
    const externalId = `MLB${digits}`;
    return {
      marketplace: "MERCADO_LIVRE",
      externalId,
      resourceType: "ITEM",
      canonicalUrl: `https://produto.mercadolivre.com.br/MLB-${digits}`,
      originalUrl: rawUrl.trim(),
      strippedParams,
    };
  }

  // Fallback: query param wid=MLB...
  const wid = parsed.searchParams.get("wid");
  if (wid && /^MLB\d{6,15}$/i.test(wid)) {
    const digits = wid.replace(/^MLB/i, "");
    return {
      marketplace: "MERCADO_LIVRE",
      externalId: `MLB${digits}`,
      resourceType: "ITEM",
      canonicalUrl: `https://produto.mercadolivre.com.br/MLB-${digits}`,
      originalUrl: rawUrl.trim(),
      strippedParams,
    };
  }

  throw new UnsupportedMarketplaceUrlError(
    "Não foi possível identificar o código MLB do produto nesta URL do Mercado Livre."
  );
}

export function normalizeAmazonUrl(rawUrl: string): NormalizedProductUrl {
  const parsed = safeParseUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (host === "amzn.to" || host === "a.co") {
    throw new UnsupportedMarketplaceUrlError(
      "Links encurtados da Amazon (amzn.to / a.co) precisam ser abertos no navegador antes — cole a URL completa da página do produto (/dp/ASIN)."
    );
  }
  const strippedParams = Array.from(parsed.searchParams.keys());

  if (parsed.pathname.includes("/ref=")) {
    strippedParams.push("ref_path");
  }

  const asinMatch = parsed.pathname.match(
    /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/([A-Z0-9]{10})(?:[/?#]|$)/i
  );

  if (!asinMatch) {
    throw new UnsupportedMarketplaceUrlError(
      "Não foi possível extrair o código ASIN (10 caracteres) desta URL da Amazon Brasil. Use um link de página de produto (/dp/ASIN)."
    );
  }

  const asin = asinMatch[1].toUpperCase();

  return {
    marketplace: "AMAZON",
    externalId: asin,
    canonicalUrl: `https://www.amazon.com.br/dp/${asin}`,
    originalUrl: rawUrl.trim(),
    strippedParams,
  };
}

export function normalizeShopeeUrl(rawUrl: string): NormalizedProductUrl {
  const parsed = safeParseUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (
    host === "shope.ee" ||
    host === "br.shp.ee" ||
    host === "s.shopee.com.br"
  ) {
    throw new UnsupportedMarketplaceUrlError(
      "Links encurtados da Shopee (shope.ee / br.shp.ee / s.shopee.com.br) precisam ser expandidos — cole a URL completa da página do produto (-i.SHOP.ITEM ou /product/SHOP/ITEM)."
    );
  }
  const strippedParams = Array.from(parsed.searchParams.keys());

  // Formato padrão: /Nome-Do-Produto-i.<shopId>.<itemId>
  const slugMatch = parsed.pathname.match(/-i\.(\d+)\.(\d+)/i);
  if (slugMatch) {
    const [, shopId, itemId] = slugMatch;
    return {
      marketplace: "SHOPEE",
      externalId: `${shopId}_${itemId}`,
      canonicalUrl: `https://shopee.com.br/product/${shopId}/${itemId}`,
      originalUrl: rawUrl.trim(),
      strippedParams,
    };
  }

  // Formato direto: /product/<shopId>/<itemId>
  const directMatch = parsed.pathname.match(/\/product\/(\d+)\/(\d+)/i);
  if (directMatch) {
    const [, shopId, itemId] = directMatch;
    return {
      marketplace: "SHOPEE",
      externalId: `${shopId}_${itemId}`,
      canonicalUrl: `https://shopee.com.br/product/${shopId}/${itemId}`,
      originalUrl: rawUrl.trim(),
      strippedParams,
    };
  }

  throw new UnsupportedMarketplaceUrlError(
    "Não foi possível extrair shopId e itemId desta URL da Shopee. Use um link de produto (-i.SHOP.ITEM ou /product/SHOP/ITEM)."
  );
}

export function normalizeProductUrl(rawUrl: string): NormalizedProductUrl {
  const marketplace = detectMarketplaceFromUrl(rawUrl);
  if (!marketplace) {
    throw new UnsupportedMarketplaceUrlError(
      "Marketplace não suportado. Cole um link do Mercado Livre, Amazon Brasil ou Shopee."
    );
  }

  switch (marketplace) {
    case "MERCADO_LIVRE":
      return normalizeMercadoLivreUrl(rawUrl);
    case "AMAZON":
      return normalizeAmazonUrl(rawUrl);
    case "SHOPEE":
      return normalizeShopeeUrl(rawUrl);
  }
}
