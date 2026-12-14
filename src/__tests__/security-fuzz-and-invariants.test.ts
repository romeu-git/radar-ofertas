import { describe, expect, it, vi } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  safeCompareSecret,
} from "@/lib/security/crypto";
import { validateMarketplaceAffiliateUrl } from "@/lib/security/url-safety";
import { validateSafeWebhookUrl } from "@/lib/broadcasts/webhook-sender";
import { checkRateLimitDistributed } from "@/lib/security/rate-limit";
import {
  DEFAULT_WISHLIST_THEME,
  wishlistThemeSchema,
} from "@/lib/wishlists/theme";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";

describe("Invariantes de Criptografia & Timing-Safe Secrets", () => {
  it("valida safeCompareSecret em tempo constante para comprimentos iguais e distintos", () => {
    expect(safeCompareSecret("super-secret-cron-2026", "super-secret-cron-2026")).toBe(true);
    expect(safeCompareSecret("super-secret-cron-2026", "super-secret-cron-2027")).toBe(false);
    expect(safeCompareSecret("short", "much-longer-secret-value")).toBe(false);
    expect(safeCompareSecret("", "")).toBe(false);
    expect(safeCompareSecret(null, "abc")).toBe(false);
  });

  it("preserva round-trip AES-256-GCM para múltiplos payloads Unicode e longos", () => {
    const samples = [
      "tok_live_abc123",
      "🔑 segredo-com-acentos-ção-é-ü",
      "A".repeat(2048),
      "line1\nline2:with:colons",
    ];
    for (const s of samples) {
      const enc = encryptSecret(s, "unit-test-master-key-32-characters!");
      expect(enc.startsWith("enc:v1:")).toBe(true);
      expect(decryptSecret(enc, "unit-test-master-key-32-characters!")).toBe(s);
    }
  });
});

describe("Fuzzing Hostil — Anti-Open-Redirect, SSRF e CSS Injection", () => {
  const hostileUrls = [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "http://www.amazon.com.br/dp/B09HM94VDS",
    "https://amazon.com.br@evil.example/dp/B09HM94VDS",
    "https://amazon.com.br.evil.example/dp/B09HM94VDS",
    "https://mercadolivre.com.br.attacker.io/p/MLB123",
    "https://shopee.com.br.phish.net/product/1/2",
    "https://127.0.0.1/admin",
    "https://localhost:3000/api/auth/me",
    "https://169.254.169.254/latest/meta-data/",
    "https://[::1]/secret",
    "https://evil.example/?next=https://www.amazon.com.br",
    "ftp://amazon.com.br/file",
    "",
    "   ",
  ];

  it("rejeita 100% dos vetores hostis em validateMarketplaceAffiliateUrl", () => {
    for (const url of hostileUrls) {
      expect(validateMarketplaceAffiliateUrl(url).valid, `falhou em: ${url}`).toBe(false);
    }
  });

  const ssrfWebhookVectors = [
    "http://hooks.slack.com/services/123",
    "https://localhost/hook",
    "https://127.0.0.1/hook",
    "https://10.0.0.5/internal",
    "https://172.16.0.10/internal",
    "https://192.168.1.1/router",
    "https://169.254.169.254/latest/meta-data",
    "https://0.0.0.0/hook",
  ];

  it("rejeita 100% dos vetores SSRF em validateSafeWebhookUrl", () => {
    for (const url of ssrfWebhookVectors) {
      expect(validateSafeWebhookUrl(url).valid, `SSRF não bloqueado: ${url}`).toBe(false);
    }
  });

  const cssInjectionVectors = [
    "#111318; background: url(javascript:alert(1))",
    "expression(alert(1))",
    "</style><script>alert(1)</script>",
    "rgb(255,0,0)",
    "#FFF",
    "#12345G",
    "transparent",
  ];

  it("rejeita 100% dos vetores de CSS injection em wishlistThemeSchema", () => {
    for (const bad of cssInjectionVectors) {
      const res = wishlistThemeSchema.safeParse({
        ...DEFAULT_WISHLIST_THEME,
        pageBg: bad,
      });
      expect(res.success, `CSS injection aceito: ${bad}`).toBe(false);
    }
  });
});

describe("Upstash Redis REST Rate-Limit Adapter + Fallback Seguro", () => {
  it("usa backend redis quando UPSTASH_REDIS_REST_URL/TOKEN estão definidos e cai para memory em erro", async () => {
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.UPSTASH_REDIS_REST_URL = "https://mock-upstash.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "mock-token";

    try {
      const okFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([{ result: 2 }, { result: 1 }, { result: 55 }]),
          { status: 200 }
        )
      );
      const r1 = await checkRateLimitDistributed(
        "test-redis-ok",
        5,
        60_000,
        okFetch as unknown as typeof fetch
      );
      expect(r1.backend).toBe("redis");
      expect(r1.allowed).toBe(true);
      expect(r1.remaining).toBe(3);

      const blockedFetch = vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([{ result: 6 }, { result: 0 }, { result: 42 }]),
          { status: 200 }
        )
      );
      const r2 = await checkRateLimitDistributed(
        "test-redis-block",
        5,
        60_000,
        blockedFetch as unknown as typeof fetch
      );
      expect(r2.backend).toBe("redis");
      expect(r2.allowed).toBe(false);
      expect(r2.retryAfterSeconds).toBe(42);

      const failingFetch = vi.fn().mockRejectedValue(new Error("timeout"));
      const r3 = await checkRateLimitDistributed(
        "test-redis-fallback",
        5,
        60_000,
        failingFetch as unknown as typeof fetch
      );
      expect(r3.backend).toBe("memory");
      expect(r3.allowed).toBe(true);
    } finally {
      if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
    }
  });
});

describe("Invariantes Matemáticos do Buy-Signal (0..100)", () => {
  it("sempre mantém score entre 0 e 100 sob entradas extremas", () => {
    const cases = [
      { currentPriceCents: 1, allTimeLowCents: 100000, average30dCents: 100000, isAtAllTimeLow: true, isFakePromo: false, inStock: true, couponDiscountCents: 99999 },
      { currentPriceCents: 99999999, allTimeLowCents: 100, average30dCents: 100, isAtAllTimeLow: false, isFakePromo: false, inStock: true },
      { currentPriceCents: 50000, allTimeLowCents: null, average30dCents: null, isAtAllTimeLow: false, isFakePromo: true, inStock: true },
      { currentPriceCents: 0, allTimeLowCents: 0, average30dCents: 0, isAtAllTimeLow: false, isFakePromo: false, inStock: false },
    ];
    for (const c of cases) {
      const res = computeBuySignal(c);
      expect(res.score).toBeGreaterThanOrEqual(0);
      expect(res.score).toBeLessThanOrEqual(100);
      if (!c.inStock) expect(res.score).toBe(0);
      if (c.inStock && c.isFakePromo) expect(res.verdict).toBe("AVOID");
    }
  });
});
