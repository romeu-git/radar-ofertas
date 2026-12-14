import { describe, expect, it } from "vitest";
import {
  detectMarketplaceFromUrl,
  normalizeProductUrl,
  UnsupportedMarketplaceUrlError,
} from "@/lib/marketplaces/url-parser";

describe("Marketplace URL Parser & Normalizer", () => {
  it("detects and normalizes Mercado Livre product listing URLs stripping old tracking", () => {
    const dirtyUrl =
      "https://produto.mercadolivre.com.br/MLB-3948271650-apple-airpods-pro-2-geracao?matt_tool=11111&matt_word=concorrente&utm_source=ig";
    const result = normalizeProductUrl(dirtyUrl);

    expect(result.marketplace).toBe("MERCADO_LIVRE");
    expect(result.externalId).toBe("MLB3948271650");
    expect(result.canonicalUrl).toBe(
      "https://produto.mercadolivre.com.br/MLB-3948271650"
    );
    expect(result.strippedParams).toContain("matt_tool");
    expect(result.strippedParams).toContain("utm_source");
  });

  it("normalizes Mercado Livre catalog (/p/MLB...) URLs", () => {
    const url =
      "https://www.mercadolivre.com.br/fone-apple/p/MLB23456789?pdp_filters=category:MLB1000";
    const result = normalizeProductUrl(url);

    expect(result.marketplace).toBe("MERCADO_LIVRE");
    expect(result.externalId).toBe("MLB23456789");
    expect(result.canonicalUrl).toBe(
      "https://www.mercadolivre.com.br/p/MLB23456789"
    );
  });

  it("normalizes Amazon Brasil /dp/ and /gp/product/ URLs stripping competitor tag and ref", () => {
    const dirtyUrl =
      "https://www.amazon.com.br/Kindle-Paperwhite-16-GB/dp/B0CFPWLGF2/ref=sr_1_1?tag=concorrente-20&psc=1&pd_rd_w=xyz";
    const result = normalizeProductUrl(dirtyUrl);

    expect(result.marketplace).toBe("AMAZON");
    expect(result.externalId).toBe("B0CFPWLGF2");
    expect(result.canonicalUrl).toBe("https://www.amazon.com.br/dp/B0CFPWLGF2");
    expect(result.strippedParams).toContain("tag");
    expect(result.strippedParams).toContain("ref_path");

    const gpUrl = "https://www.amazon.com.br/gp/product/b09b8vgcr8?tag=old-20";
    const gpResult = normalizeProductUrl(gpUrl);
    expect(gpResult.externalId).toBe("B09B8VGCR8");
    expect(gpResult.canonicalUrl).toBe("https://www.amazon.com.br/dp/B09B8VGCR8");
  });

  it("normalizes Shopee -i.shop.item and /product/shop/item URLs", () => {
    const slugUrl =
      "https://shopee.com.br/Fone-QCY-T13-ANC-i.482910344.23948102934?sp_atk=abcdef&af_siteid=999";
    const result = normalizeProductUrl(slugUrl);

    expect(result.marketplace).toBe("SHOPEE");
    expect(result.externalId).toBe("482910344_23948102934");
    expect(result.canonicalUrl).toBe(
      "https://shopee.com.br/product/482910344/23948102934"
    );
    expect(result.strippedParams).toContain("sp_atk");
    expect(result.strippedParams).toContain("af_siteid");

    const directUrl =
      "https://shopee.com.br/product/918273645/19283746501?utm_campaign=test";
    const directResult = normalizeProductUrl(directUrl);
    expect(directResult.externalId).toBe("918273645_19283746501");
  });

  it("rejects unsupported marketplaces and malformed URLs", () => {
    expect(detectMarketplaceFromUrl("https://www.magazineluiza.com.br/p/123")).toBeNull();
    expect(() =>
      normalizeProductUrl("https://www.magazineluiza.com.br/p/123")
    ).toThrow(UnsupportedMarketplaceUrlError);
    expect(() => normalizeProductUrl("nao-e-url")).toThrow(
      UnsupportedMarketplaceUrlError
    );
  });
});
