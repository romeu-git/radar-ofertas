import { describe, expect, it } from "vitest";
import {
  encryptSecret,
  decryptSecret,
  signHmacSha256Hex,
  verifyHmacSha256Hex,
} from "@/lib/security/crypto";
import {
  checkRateLimit,
  clearRateLimitKey,
} from "@/lib/security/rate-limit";
import { getPlanEntitlements } from "@/lib/billing/entitlements";
import {
  calculateCouponDiscount,
  findBestCouponForOffer,
  rankCanonicalProductOffers,
  type CouponCandidate,
} from "@/lib/intelligence/best-deal";

describe("Security Hardening — Crypto, HMAC, Rate-Limit, Entitlements", () => {
  it("encrypts and decrypts webhook secrets with AES-256-GCM and rejects tampering", () => {
    const secret = "test-master-encryption-key-32bytes-long";
    const encrypted = encryptSecret("bot123456:ABC-DEF_secret_token", secret);
    expect(encrypted.startsWith("enc:v1:")).toBe(true);
    expect(encrypted).not.toContain("bot123456");

    const decrypted = decryptSecret(encrypted, secret);
    expect(decrypted).toBe("bot123456:ABC-DEF_secret_token");

    // Tampered ciphertext byte must fail GCM auth tag verification
    const parts = encrypted.split(":");
    const orig = parts[4];
    const flipped = (orig[0] === "A" ? "B" : "A") + orig.slice(1);
    const tampered = [parts[0], parts[1], parts[2], parts[3], flipped].join(":");
    expect(() => decryptSecret(tampered, secret)).toThrow();
  });

  it("verifies HMAC-SHA256 payment webhook signatures in constant time", () => {
    const payload = JSON.stringify({ id: "evt_1", type: "subscription.activated" });
    const sig = signHmacSha256Hex(payload, "whsec_test_123");

    expect(verifyHmacSha256Hex(payload, sig, "whsec_test_123")).toBe(true);
    expect(verifyHmacSha256Hex(payload, sig, "wrong_secret")).toBe(false);
    expect(verifyHmacSha256Hex(payload + " ", sig, "whsec_test_123")).toBe(false);
  });

  it("enforces sliding-window rate limiting and computes Retry-After", () => {
    const key = "test:login:ip";
    clearRateLimitKey(key);
    const t0 = 1_700_000_000_000;

    expect(checkRateLimit(key, 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000, t0 + 1000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After window passes, allowed again
    expect(checkRateLimit(key, 2, 60_000, t0 + 61_000).allowed).toBe(true);
    clearRateLimitKey(key);
  });

  it("enforces server-side plan entitlements accurately", () => {
    expect(getPlanEntitlements("FREE", "USER").allowWhatsAppAlerts).toBe(false);
    expect(getPlanEntitlements("FREE", "USER").maxMonitors).toBe(5);
    expect(getPlanEntitlements("PRO", "USER").allowWhatsAppAlerts).toBe(true);
    expect(getPlanEntitlements("PRO", "USER").maxMonitors).toBe(50);
    expect(getPlanEntitlements("FREE", "ADMIN").tier).toBe("AGENCY");
  });
});

describe("Coupon Hub & Cross-Marketplace Best-Deal Comparator", () => {
  const now = new Date("2026-12-13T12:00:00Z");

  const sampleCoupons: CouponCandidate[] = [
    {
      id: "c1",
      marketplace: "MERCADO_LIVRE",
      code: "TECH100",
      title: "R$ 100 OFF",
      category: "AUDIO",
      discountType: "FIXED",
      discountValue: 10000,
      minOrderCents: 99900,
      maxDiscountCents: 10000,
      affiliateLandingUrl: null,
      expiresAt: new Date("2026-12-30T12:00:00Z"),
      isVerified: true,
      isActive: true,
      workedCount: 90,
      failedCount: 10,
    },
    {
      id: "c2",
      marketplace: "MERCADO_LIVRE",
      code: "ML10",
      title: "10% OFF cap R$ 80",
      category: "GERAL",
      discountType: "PERCENT",
      discountValue: 10,
      minOrderCents: 10000,
      maxDiscountCents: 8000,
      affiliateLandingUrl: null,
      expiresAt: new Date("2026-12-30T12:00:00Z"),
      isVerified: true,
      isActive: true,
      workedCount: 50,
      failedCount: 0,
    },
    {
      id: "c3",
      marketplace: "AMAZON",
      code: "EXPIRED",
      title: "50% OFF Expirado",
      category: "GERAL",
      discountType: "PERCENT",
      discountValue: 50,
      minOrderCents: 0,
      maxDiscountCents: null,
      affiliateLandingUrl: null,
      expiresAt: new Date("2026-12-01T12:00:00Z"),
      isVerified: true,
      isActive: true,
      workedCount: 0,
      failedCount: 0,
    },
  ];

  it("respects minOrder, maxDiscount cap, and expiration when calculating coupons", () => {
    expect(
      calculateCouponDiscount(50000, sampleCoupons[0], "AUDIO", now).eligible
    ).toBe(false);
    expect(
      calculateCouponDiscount(150000, sampleCoupons[1], "AUDIO", now).discountCents
    ).toBe(8000); // capped at R$ 80
    expect(
      calculateCouponDiscount(150000, sampleCoupons[2], "AUDIO", now).eligible
    ).toBe(false); // expired
  });

  it("picks highest-savings coupon and ranks best effective price excluding fake promos", () => {
    const best = findBestCouponForOffer(
      {
        marketplace: "MERCADO_LIVRE",
        category: "AUDIO",
        currentPriceCents: 150000,
        inStock: true,
      },
      sampleCoupons,
      now
    );
    expect(best?.code).toBe("TECH100");
    expect(best?.netPriceCents).toBe(140000);

    const ranked = rankCanonicalProductOffers(
      {
        id: "canon-1",
        slug: "airpods",
        name: "AirPods Pro 2",
        brand: "Apple",
        category: "AUDIO",
        imageUrl: null,
      },
      [
        {
          id: "p-ml",
          marketplace: "MERCADO_LIVRE",
          externalId: "MLB12345678",
          canonicalUrl: "https://produto.mercadolivre.com.br/MLB-12345678",
          title: "AirPods ML",
          category: "AUDIO",
          imageUrl: null,
          currentPriceCents: 150000,
          originalPriceCents: 199900,
          inStock: true,
          sellerName: "Apple ML",
          priceSource: "MOCK",
          isAtAllTimeLow: true,
          isFakePromo: false,
          fakePromoReason: null,
          avg30dCents: 185000,
          change30dPercent: -18,
        },
        {
          id: "p-amz-fake",
          marketplace: "AMAZON",
          externalId: "B0CHWRXH8B",
          canonicalUrl: "https://www.amazon.com.br/dp/B0CHWRXH8B",
          title: "AirPods Amazon Falsa Promo",
          category: "AUDIO",
          imageUrl: null,
          currentPriceCents: 135000,
          originalPriceCents: 299900,
          inStock: true,
          sellerName: "Terceiro",
          priceSource: "MOCK",
          isAtAllTimeLow: false,
          isFakePromo: true,
          fakePromoReason: "Metade do dobro",
          avg30dCents: 130000,
          change30dPercent: 4,
        },
      ],
      sampleCoupons,
      now
    );

    // Mesmo com preço nominal menor na Amazon falsa promo, o vencedor válido é o ML com cupom TECH100!
    expect(ranked.winner?.id).toBe("p-ml");
    expect(ranked.winner?.effectivePriceCents).toBe(140000);
    expect(ranked.winner?.bestCoupon?.code).toBe("TECH100");
    expect(ranked.winner?.affiliateUrl).toContain("matt_tool=");
  });
});
