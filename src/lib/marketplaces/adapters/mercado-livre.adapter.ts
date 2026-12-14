import { getEnvConfig } from "@/lib/env";
import type {
  FetchProductContext,
  MarketplaceAdapter,
  NormalizedProductUrl,
  ProductMetadata,
} from "@/lib/marketplaces/types";
import {
  detectMarketplaceFromUrl,
  normalizeMercadoLivreUrl,
} from "@/lib/marketplaces/url-parser";

interface MercadoLivreApiItem {
  id: string;
  title: string;
  price: number;
  original_price?: number | null;
  available_quantity?: number;
  status?: string;
  thumbnail?: string;
  pictures?: Array<{ secure_url?: string; url?: string }>;
  seller_id?: number;
}

interface MercadoLivreCatalogProduct {
  id: string;
  name: string;
  pictures?: Array<{ url?: string }>;
  buy_box_winner?: {
    item_id?: string;
    price?: number;
    original_price?: number | null;
    seller_id?: number;
  } | null;
}

let cachedOAuthToken: { token: string; expiresAt: number } | null = null;

async function resolveMercadoLivreBearerToken(): Promise<string | null> {
  const {
    mercadoLivreAccessToken,
    mercadoLivreClientId,
    mercadoLivreClientSecret,
  } = getEnvConfig().marketplaces;

  if (mercadoLivreAccessToken) {
    return mercadoLivreAccessToken;
  }

  if (cachedOAuthToken && Date.now() < cachedOAuthToken.expiresAt - 60_000) {
    return cachedOAuthToken.token;
  }

  if (!mercadoLivreClientId || !mercadoLivreClientSecret) {
    return null;
  }

  const res = await fetch("https://api.mercadolibre.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: mercadoLivreClientId,
      client_secret: mercadoLivreClientSecret,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(
      `Falha ao obter token OAuth2 do Mercado Livre (HTTP ${res.status}). Verifique MERCADOLIVRE_CLIENT_ID e MERCADOLIVRE_CLIENT_SECRET.`
    );
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in?: number;
  };
  cachedOAuthToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 21600) * 1000,
  };
  return data.access_token;
}

/**
 * Adapter oficial do Mercado Livre.
 * Suporta tanto páginas de catálogo (/p/MLB... -> /products/{id}) quanto anúncios (/MLB-... -> /items/{id})
 * usando OAuth2 Bearer Token conforme exigido pela PolicyAgent do Mercado Livre.
 */
export class MercadoLivreAdapter implements MarketplaceAdapter {
  readonly marketplace = "MERCADO_LIVRE" as const;
  readonly isMock = false;

  canHandle(url: string): boolean {
    return detectMarketplaceFromUrl(url) === "MERCADO_LIVRE";
  }

  normalizeUrl(url: string): NormalizedProductUrl {
    return normalizeMercadoLivreUrl(url);
  }

  async fetchProduct(
    normalized: NormalizedProductUrl,
    context?: FetchProductContext
  ): Promise<ProductMetadata> {
    const token = await resolveMercadoLivreBearerToken();
    if (!token) {
      throw new Error(
        "A API oficial do Mercado Livre exige autenticação OAuth2 (PolicyAgent bloqueia chamadas anônimas com 401/403). Configure MERCADOLIVRE_ACCESS_TOKEN (ou MERCADOLIVRE_CLIENT_ID + SECRET) no .env ou mantenha USE_MOCK_SCRAPERS=true com edição manual de preço."
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    const isCatalog =
      normalized.resourceType === "CATALOG" ||
      normalized.canonicalUrl.includes("/p/");

    if (isCatalog) {
      const res = await fetch(
        `https://api.mercadolibre.com/products/${normalized.externalId}`,
        { headers, cache: "no-store" }
      );

      if (!res.ok) {
        throw new Error(
          `MercadoLivreAdapter (/products/${normalized.externalId}) retornou HTTP ${res.status}. Verifique permissões/escopos do seu app no Mercado Livre Developers.`
        );
      }

      const catalog = (await res.json()) as MercadoLivreCatalogProduct;
      const winner = catalog.buy_box_winner;

      if (!winner || typeof winner.price !== "number") {
        throw new Error(
          `O catálogo ${normalized.externalId} foi encontrado ("${catalog.name}"), mas a API do Mercado Livre não retornou buy_box_winner com preço para este app/token.`
        );
      }

      return {
        marketplace: "MERCADO_LIVRE",
        externalId: normalized.externalId,
        canonicalUrl: normalized.canonicalUrl,
        title: catalog.name || context?.existingTitle || normalized.externalId,
        imageUrl:
          catalog.pictures?.[0]?.url ??
          context?.existingImageUrl ??
          "/products/default.svg",
        priceCents: Math.round(winner.price * 100),
        originalPriceCents:
          winner.original_price && winner.original_price > 0
            ? Math.round(winner.original_price * 100)
            : null,
        inStock: true,
        sellerName: winner.seller_id
          ? `Vendedor ML #${winner.seller_id}`
          : context?.existingSellerName ?? "Mercado Livre",
        priceSource: "LIVE_API",
        checkedAt: new Date(),
      };
    }

    const res = await fetch(
      `https://api.mercadolibre.com/items/${normalized.externalId}`,
      { headers, cache: "no-store" }
    );

    if (!res.ok) {
      throw new Error(
        `MercadoLivreAdapter (/items/${normalized.externalId}) retornou HTTP ${res.status}. Verifique o token OAuth2 e políticas da conta.`
      );
    }

    const data = (await res.json()) as MercadoLivreApiItem;
    const priceCents = Math.round((data.price ?? 0) * 100);
    const originalPriceCents =
      data.original_price && data.original_price > 0
        ? Math.round(data.original_price * 100)
        : null;

    return {
      marketplace: "MERCADO_LIVRE",
      externalId: normalized.externalId,
      canonicalUrl: normalized.canonicalUrl,
      title: data.title || context?.existingTitle || `Produto ${normalized.externalId}`,
      imageUrl:
        data.pictures?.[0]?.secure_url ??
        data.thumbnail ??
        context?.existingImageUrl ??
        "/products/default.svg",
      priceCents,
      originalPriceCents,
      inStock: (data.available_quantity ?? 1) > 0 && data.status !== "paused",
      sellerName: data.seller_id
        ? `Vendedor ML #${data.seller_id}`
        : context?.existingSellerName ?? "Mercado Livre",
      priceSource: "LIVE_API",
      checkedAt: new Date(),
    };
  }
}
