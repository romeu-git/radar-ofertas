import { describe, expect, it } from "vitest";
import { simulatePaymentOptions } from "@/lib/intelligence/payment-simulator";
import { validateMarketplaceAffiliateUrl } from "@/lib/security/url-safety";
import {
  estimateCommissionCents,
  normalizeClickSource,
  slugifyWishlistTitle,
} from "@/lib/affiliates/analytics";

describe("Simulador de Pagamento (Pix + Cashback vs Parcelamento)", () => {
  it("recomenda Pix quando o desconto à vista supera o rendimento de parcelar", () => {
    const res = simulatePaymentOptions({
      storePriceCents: 200000, // R$ 2.000,00
      couponDiscountCents: 20000, // R$ 200,00 cupom -> base R$ 1.800,00
      pixDiscountPercent: 10, // 10% no Pix -> R$ 1.620,00
      cashbackPercent: 5, // 5% cashback -> R$ 81,00 volta -> líq R$ 1.539,00
      installmentsCount: 10,
      monthlyYieldPercent: 0.85,
    });

    expect(res.priceAfterCouponCents).toBe(180000);
    expect(res.pixGrossCents).toBe(162000);
    expect(res.pixCashbackCents).toBe(8100);
    expect(res.pixEffectiveCents).toBe(153900);
    expect(res.installmentMonthlyCents).toBe(18000);
    expect(res.recommendation).toBe("PIX");
    expect(res.savingsWithRecommendedCents).toBeGreaterThan(0);
  });

  it("recomenda Parcelamento sem juros quando não há desconto no Pix e há 12 parcelas", () => {
    const res = simulatePaymentOptions({
      storePriceCents: 120000, // R$ 1.200,00
      couponDiscountCents: 0,
      pixDiscountPercent: 0,
      cashbackPercent: 2,
      installmentsCount: 12,
      monthlyYieldPercent: 0.85,
    });

    expect(res.recommendation).toBe("INSTALLMENTS");
    expect(res.installmentPresentValueCents).toBeLessThan(res.pixEffectiveCents);
  });
});

describe("Anti-Open-Redirect em affiliateLandingUrl de Cupons", () => {
  it("aceita URLs HTTPS oficiais dos marketplaces e shortlinks homologados", () => {
    expect(
      validateMarketplaceAffiliateUrl(
        "https://www.mercadolivre.com.br/cupons?matt_tool=123"
      ).valid
    ).toBe(true);
    expect(
      validateMarketplaceAffiliateUrl(
        "https://www.amazon.com.br/gp/goldbox?tag=radar-20"
      ).valid
    ).toBe(true);
    expect(
      validateMarketplaceAffiliateUrl(
        "https://shopee.com.br/m/cupom-de-desconto"
      ).valid
    ).toBe(true);
    expect(
      validateMarketplaceAffiliateUrl("https://amzn.to/4abcdef").valid
    ).toBe(true);
  });

  it("bloqueia domínios maliciosos, subdomínios spoofed, HTTP e javascript:", () => {
    expect(
      validateMarketplaceAffiliateUrl(
        "https://mercadolivre.com.br.evil.com/phish"
      ).valid
    ).toBe(false);
    expect(
      validateMarketplaceAffiliateUrl("http://www.amazon.com.br/gp/goldbox")
        .valid
    ).toBe(false);
    expect(
      validateMarketplaceAffiliateUrl("https://evil-site.example/redirect")
        .valid
    ).toBe(false);
    expect(
      validateMarketplaceAffiliateUrl("javascript:alert(1)").valid
    ).toBe(false);
  });
});

describe("Telemetria e Helpers de Afiliados / Vitrines", () => {
  it("estima comissão corretamente por marketplace", () => {
    expect(estimateCommissionCents("MERCADO_LIVRE", 100000)).toBe(6000);
    expect(estimateCommissionCents("AMAZON", 100000)).toBe(8000);
    expect(estimateCommissionCents("SHOPEE", 100000)).toBe(5000);
    expect(estimateCommissionCents("AMAZON", 0)).toBe(0);
  });

  it("sanitiza origem de clique para enum válido", () => {
    expect(normalizeClickSource("wishlist")).toBe("WISHLIST");
    expect(normalizeClickSource("COMPARE")).toBe("COMPARE");
    expect(normalizeClickSource("evil_injection")).toBe("DIRECT");
    expect(normalizeClickSource(null)).toBe("DIRECT");
  });

  it("gera slugs limpos sem acentos para vitrines", () => {
    expect(slugifyWishlistTitle("Setup Home Office & Café 2026!")).toBe(
      "setup-home-office-cafe-2026"
    );
  });
});
