import { describe, expect, it } from "vitest";
import { MARKETPLACE_META } from "@/lib/utils";
import { resolveAllowedCouponCorsOrigin } from "@/lib/security/cors";
import { rankCanonicalProductOffers } from "@/lib/intelligence/best-deal";

describe("Brand Hex Palettes, Comparator Ranking, and Restricted CORS", () => {
  it("uses official documented brand hex colors for Mercado Livre, Amazon, and Shopee", () => {
    expect(MARKETPLACE_META.MERCADO_LIVRE.primaryHex).toBe("#FFE600");
    expect(MARKETPLACE_META.MERCADO_LIVRE.secondaryHex).toBe("#2D3277");
    expect(MARKETPLACE_META.MERCADO_LIVRE.actionHex).toBe("#3483FA");

    expect(MARKETPLACE_META.AMAZON.primaryHex).toBe("#146EB4");
    expect(MARKETPLACE_META.AMAZON.secondaryHex).toBe("#232F3E");
    expect(MARKETPLACE_META.AMAZON.actionHex).toBe("#0F5A96");

    expect(MARKETPLACE_META.SHOPEE.primaryHex).toBe("#EE4D2D");
    expect(MARKETPLACE_META.SHOPEE.secondaryHex).toBe("#D0011B");
    expect(MARKETPLACE_META.SHOPEE.actionHex).toBe("#FF7337");
  });

  it("restricts /api/coupons CORS in production to app URL and official Chrome extension ID", () => {
    expect(
      resolveAllowedCouponCorsOrigin("https://evil-site.com", {
        appUrl: "https://radarofertas.com.br",
        chromeExtensionId: "abcdefghijklmnop",
        nodeEnv: "production",
      })
    ).toBeNull();

    expect(
      resolveAllowedCouponCorsOrigin("chrome-extension://other-extension", {
        appUrl: "https://radarofertas.com.br",
        chromeExtensionId: "abcdefghijklmnop",
        nodeEnv: "production",
      })
    ).toBeNull();

    expect(
      resolveAllowedCouponCorsOrigin("chrome-extension://abcdefghijklmnop", {
        appUrl: "https://radarofertas.com.br",
        chromeExtensionId: "abcdefghijklmnop",
        nodeEnv: "production",
      })
    ).toBe("chrome-extension://abcdefghijklmnop");

    // In local dev without published ID, unpacked chrome-extension:// is permitted
    expect(
      resolveAllowedCouponCorsOrigin("chrome-extension://unpackedlocaldev", {
        appUrl: "http://localhost:3000",
        chromeExtensionId: "",
        nodeEnv: "development",
      })
    ).toBe("chrome-extension://unpackedlocaldev");
  });

  it("ranks Comparator offers strictly from lowest effective price (1st) to highest (3rd) without fake-promo ordering", () => {
    const res = rankCanonicalProductOffers(
      {
        id: "canon-test",
        slug: "test-item",
        name: "Produto Teste",
        brand: "Marca",
        category: "TECH",
        imageUrl: null,
      },
      [
        {
          id: "expensive",
          marketplace: "SHOPEE",
          externalId: "1_1",
          canonicalUrl: "https://shopee.com.br/product/1/1",
          title: "Mais caro",
          category: "TECH",
          imageUrl: null,
          currentPriceCents: 200000,
          originalPriceCents: 250000,
          inStock: true,
          sellerName: "Shopee",
          priceSource: "MOCK",
          isAtAllTimeLow: false,
          isFakePromo: true,
          fakePromoReason: "Inflado",
          avg30dCents: 200000,
          change30dPercent: 0,
        },
        {
          id: "cheapest",
          marketplace: "AMAZON",
          externalId: "B000000001",
          canonicalUrl: "https://www.amazon.com.br/dp/B000000001",
          title: "Mais barato",
          category: "TECH",
          imageUrl: null,
          currentPriceCents: 150000,
          originalPriceCents: 180000,
          inStock: true,
          sellerName: "Amazon",
          priceSource: "MOCK",
          isAtAllTimeLow: true,
          isFakePromo: false,
          fakePromoReason: null,
          avg30dCents: 170000,
          change30dPercent: -10,
        },
        {
          id: "middle",
          marketplace: "MERCADO_LIVRE",
          externalId: "MLB12345678",
          canonicalUrl: "https://produto.mercadolivre.com.br/MLB-12345678",
          title: "Intermediário",
          category: "TECH",
          imageUrl: null,
          currentPriceCents: 175000,
          originalPriceCents: 190000,
          inStock: true,
          sellerName: "ML",
          priceSource: "MOCK",
          isAtAllTimeLow: false,
          isFakePromo: false,
          fakePromoReason: null,
          avg30dCents: 180000,
          change30dPercent: -2,
        },
      ],
      [],
      new Date(),
      { ignoreFakePromoPenalty: true }
    );

    expect(res.offers.map((o) => o.id)).toEqual([
      "cheapest",
      "middle",
      "expensive",
    ]);
    expect(res.winner?.id).toBe("cheapest");
    expect(res.offers[0].isBestDeal).toBe(true);
    expect(res.offers[1].isBestDeal).toBe(false);
    expect(res.offers[2].isBestDeal).toBe(false);
  });
});
