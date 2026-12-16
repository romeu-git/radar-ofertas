import { afterEach, describe, expect, it, vi } from "vitest";
import { validateMarketplaceAffiliateUrl } from "@/lib/security/url-safety";
import {
  isShortMarketplaceUrl,
  resolveShortMarketplaceUrl,
} from "@/lib/marketplaces/short-link-resolver";
import {
  MarketplaceComingSoonError,
  UnsupportedMarketplaceUrlError,
  normalizeProductUrl,
} from "@/lib/marketplaces/url-parser";
import {
  assertMarketplaceAvailable,
  getMarketplaceAdapter,
} from "@/lib/marketplaces/registry";
import { getEnvConfig } from "@/lib/env";
import {
  buildMarketplaceCouponsLandingUrl,
  rewriteToAffiliateUrl,
} from "@/lib/affiliates/rewriter";
import {
  WEBHOOK_TIMEOUT_MS,
  sendBroadcastToChannel,
} from "@/lib/broadcasts/webhook-sender";
import { validateCsrfProtection } from "@/lib/security/csrf";
import { getClientIp } from "@/lib/security/rate-limit";

describe("Allowlist e Encurtadores — mercadolivre.com/sec/... e s.shopee.com.br", () => {
  it("aceita mercadolivre.com/sec/... e s.shopee.com.br na allowlist anti-open-redirect", () => {
    expect(
      validateMarketplaceAffiliateUrl("https://mercadolivre.com/sec/2xYzAbC").valid
    ).toBe(true);
    expect(
      validateMarketplaceAffiliateUrl("https://www.mercadolivre.com/sec/2xYzAbC").valid
    ).toBe(true);
    expect(
      validateMarketplaceAffiliateUrl("https://s.shopee.com.br/3AbCdEf").valid
    ).toBe(true);
  });

  it("rejeita HTTP, domínios falsificados, credenciais embutidas e portas não padrão", () => {
    const blocked = [
      "http://mercadolivre.com/sec/2xYzAbC",
      "http://s.shopee.com.br/3AbCdEf",
      "https://mercadolivre.com.evil.example/sec/2xYzAbC",
      "https://s.shopee.com.br.evil.example/3AbCdEf",
      "https://user:pass@mercadolivre.com/sec/2xYzAbC",
      "https://mercadolivre.com:8443/sec/2xYzAbC",
    ];
    for (const url of blocked) {
      expect(validateMarketplaceAffiliateUrl(url).valid, url).toBe(false);
    }
  });

  it("identifica mercadolivre.com/sec/... e s.shopee.com.br como encurtadores sem marcar URLs já expandidas", () => {
    expect(isShortMarketplaceUrl("https://mercadolivre.com/sec/2xYzAbC")).toBe(true);
    expect(isShortMarketplaceUrl("https://www.mercadolivre.com/sec/2xYzAbC")).toBe(true);
    expect(isShortMarketplaceUrl("https://mercadolivre.com.br/sec/2xYzAbC")).toBe(true);
    expect(isShortMarketplaceUrl("https://s.shopee.com.br/3AbCdEf")).toBe(true);

    expect(
      isShortMarketplaceUrl("https://www.mercadolivre.com.br/p/MLB23456789")
    ).toBe(false);
    expect(
      isShortMarketplaceUrl("https://shopee.com.br/product/12345/67890")
    ).toBe(false);
    expect(isShortMarketplaceUrl("http://mercadolivre.com/sec/2xYzAbC")).toBe(false);
  });

  it("expande https://mercadolivre.com/sec/... e https://s.shopee.com.br/... mantendo validação hop-a-hop anti-SSRF", async () => {
    const mlFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location: "https://www.mercadolivre.com.br/p/MLB23456789?matt_tool=123",
        },
      })
    );

    const mlRes = await resolveShortMarketplaceUrl(
      "https://mercadolivre.com/sec/2xYzAbC",
      mlFetch as unknown as typeof fetch
    );
    expect(mlRes.expanded).toBe(true);
    expect(mlRes.hops).toBe(1);
    expect(mlRes.resolvedUrl).toBe(
      "https://www.mercadolivre.com.br/p/MLB23456789?matt_tool=123"
    );
    expect(mlFetch).toHaveBeenCalledWith(
      "https://mercadolivre.com/sec/2xYzAbC",
      expect.objectContaining({ redirect: "manual" })
    );

    const shopeeFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 301,
        headers: {
          location: "https://shopee.com.br/Fone-QCY-i.482910344.23948102934",
        },
      })
    );

    const shopeeRes = await resolveShortMarketplaceUrl(
      "https://s.shopee.com.br/3AbCdEf",
      shopeeFetch as unknown as typeof fetch
    );
    expect(shopeeRes.expanded).toBe(true);
    expect(shopeeRes.hops).toBe(1);
    expect(shopeeRes.resolvedUrl).toBe(
      "https://shopee.com.br/Fone-QCY-i.482910344.23948102934"
    );

    // SSRF via redirecionamento malicioso a partir de mercadolivre.com/sec/... deve ser bloqueado
    const ssrfFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/latest/meta-data/" },
      })
    );
    await expect(
      resolveShortMarketplaceUrl(
        "https://mercadolivre.com/sec/evilssrf",
        ssrfFetch as unknown as typeof fetch
      )
    ).rejects.toThrow(UnsupportedMarketplaceUrlError);

    // Domínio externo via s.shopee.com.br deve ser bloqueado
    const externalFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "https://evil-phishing.example/steal" },
      })
    );
    await expect(
      resolveShortMarketplaceUrl(
        "https://s.shopee.com.br/evilphish",
        externalFetch as unknown as typeof fetch
      )
    ).rejects.toThrow(UnsupportedMarketplaceUrlError);
  });
});

describe("Amazon e Shopee com USE_MOCK_SCRAPERS='false' — aviso amigável 'Em breve'", () => {
  it("lança MarketplaceComingSoonError (HTTP 422) em adapters reais e assertMarketplaceAvailable", async () => {
    expect(() => assertMarketplaceAvailable("AMAZON", false)).toThrow(
      MarketplaceComingSoonError
    );
    expect(() => assertMarketplaceAvailable("SHOPEE", false)).toThrow(
      MarketplaceComingSoonError
    );
    expect(() => assertMarketplaceAvailable("MERCADO_LIVRE", false)).not.toThrow();
    expect(() => assertMarketplaceAvailable("AMAZON", true)).not.toThrow();

    const amazonAdapter = getMarketplaceAdapter("AMAZON", false);
    const amazonNormalized = normalizeProductUrl(
      "https://www.amazon.com.br/dp/B0CFPWLGF2"
    );
    await expect(amazonAdapter.fetchProduct(amazonNormalized)).rejects.toMatchObject({
      name: "MarketplaceComingSoonError",
      code: "MARKETPLACE_COMING_SOON",
      statusCode: 422,
      marketplace: "AMAZON",
      message: expect.stringMatching(/Em breve/i),
    });

    const shopeeAdapter = getMarketplaceAdapter("SHOPEE", false);
    const shopeeNormalized = normalizeProductUrl(
      "https://shopee.com.br/product/482910344/23948102934"
    );
    await expect(shopeeAdapter.fetchProduct(shopeeNormalized)).rejects.toMatchObject({
      name: "MarketplaceComingSoonError",
      code: "MARKETPLACE_COMING_SOON",
      statusCode: 422,
      marketplace: "SHOPEE",
      message: expect.stringMatching(/Em breve/i),
    });
  });
});

describe("Afiliados em produção (NODE_ENV === 'production') — zero fallback fictício", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("bloqueia fallback silencioso de tags fictícias em produção e não gera query params falsos", () => {
    Object.assign(process.env, {
      NODE_ENV: "production",
      AUTH_SECRET: "prod-secret-minimum-24-characters-long!",
      CRON_SECRET: "prod-cron-secret-16chars",
      ENCRYPTION_KEY: "prod-encryption-key-24-characters!",
    });
    delete process.env.AMAZON_AFFILIATE_TAG;
    delete process.env.MERCADOLIVRE_AFFILIATE_MATT_TOOL;
    delete process.env.MERCADOLIVRE_AFFILIATE_MATT_WORD;
    delete process.env.SHOPEE_AFFILIATE_ID;
    delete process.env.SHOPEE_SUB_ID;

    const cfg = getEnvConfig();
    expect(cfg.affiliates).toEqual({
      amazonTag: "",
      mercadoLivreMattTool: "",
      mercadoLivreMattWord: "",
      shopeeAffiliateId: "",
      shopeeSubId: "",
    });

    const mlLink = rewriteToAffiliateUrl(
      "https://www.mercadolivre.com.br/p/MLB23456789"
    );
    expect(mlLink.appliedTag).toBeNull();
    expect(mlLink.affiliateUrl).toBe("https://www.mercadolivre.com.br/p/MLB23456789");

    const amzLink = rewriteToAffiliateUrl(
      "https://www.amazon.com.br/dp/B0CFPWLGF2"
    );
    expect(amzLink.appliedTag).toBeNull();
    expect(amzLink.affiliateUrl).toBe("https://www.amazon.com.br/dp/B0CFPWLGF2");

    expect(buildMarketplaceCouponsLandingUrl("MERCADO_LIVRE")).toBe(
      "https://www.mercadolivre.com.br/cupons"
    );
    expect(buildMarketplaceCouponsLandingUrl("AMAZON")).toBe(
      "https://www.amazon.com.br/gp/goldbox"
    );
    expect(buildMarketplaceCouponsLandingUrl("SHOPEE")).toBe(
      "https://shopee.com.br/m/cupom-de-desconto"
    );
  });

  it("usa normalmente tags reais configuradas no ambiente em produção", () => {
    Object.assign(process.env, {
      NODE_ENV: "production",
      AUTH_SECRET: "prod-secret-minimum-24-characters-long!",
      CRON_SECRET: "prod-cron-secret-16chars",
      ENCRYPTION_KEY: "prod-encryption-key-24-characters!",
      MERCADOLIVRE_AFFILIATE_MATT_TOOL: "11223344",
      MERCADOLIVRE_AFFILIATE_MATT_WORD: "radarofertasreal",
    });

    const mlLink = rewriteToAffiliateUrl(
      "https://www.mercadolivre.com.br/p/MLB23456789"
    );
    expect(mlLink.appliedTag).toBe("11223344:radarofertasreal");
    expect(mlLink.affiliateUrl).toBe(
      "https://www.mercadolivre.com.br/p/MLB23456789?matt_tool=11223344&matt_word=radarofertasreal"
    );
  });
});

describe("Segurança P1 — Webhook timeout/redirect, CSRF sem Origin e prioridade de IP", () => {
  it("envia webhook com redirect: 'error', timeout de 5s via AbortController e limpa timer no finally", async () => {
    expect(WEBHOOK_TIMEOUT_MS).toBe(5000);
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );

    const res = await sendBroadcastToChannel(
      {
        id: "ch-1",
        name: "Telegram Real",
        provider: "TELEGRAM_BOT",
        webhookUrl: "https://api.telegram.org/bot123456:ABC/sendMessage",
        targetId: "-100123456",
        authToken: "bot-token",
      },
      "Oferta imperdível",
      mockFetch as unknown as typeof fetch
    );

    expect(res.status).toBe("SENT");
    expect(mockFetch).toHaveBeenCalledWith(
      "https://api.telegram.org/bot123456:ABC/sendMessage",
      expect.objectContaining({
        method: "POST",
        redirect: "error",
        signal: expect.any(AbortSignal),
      })
    );
    expect(clearTimeoutSpy).toHaveBeenCalled();

    const abortErr = new Error("The operation was aborted.");
    abortErr.name = "AbortError";
    const timeoutFetch = vi.fn().mockRejectedValue(abortErr);

    const timeoutRes = await sendBroadcastToChannel(
      {
        id: "ch-1",
        name: "Telegram Real",
        provider: "TELEGRAM_BOT",
        webhookUrl: "https://api.telegram.org/bot123456:ABC/sendMessage",
        targetId: "-100123456",
        authToken: "bot-token",
      },
      "Oferta imperdível",
      timeoutFetch as unknown as typeof fetch
    );

    expect(timeoutRes.status).toBe("FAILED");
    expect(timeoutRes.errorMessage).toMatch(/Timeout.*5s/i);

    clearTimeoutSpy.mockRestore();
  });

  it("endurece CSRF quando Origin está ausente sem quebrar webhooks nem cron Bearer legítimo", () => {
    // 1. Origin ausente + sem Referer + sem Sec-Fetch-Site -> BLOQUEADO
    expect(
      validateCsrfProtection(
        new Headers({ host: "radarofertas.vercel.app" }),
        "/api/monitors"
      ).allowed
    ).toBe(false);

    // 2. Origin ausente + Referer mesmo host -> PERMITIDO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          referer: "https://radarofertas.vercel.app/dashboard",
        }),
        "/api/monitors"
      ).allowed
    ).toBe(true);

    // 3. Origin ausente + Referer de outro domínio -> BLOQUEADO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          referer: "https://attacker.example/csrf",
        }),
        "/api/monitors"
      ).allowed
    ).toBe(false);

    // 4. Origin ausente + Referer ausente + Sec-Fetch-Site: same-origin -> PERMITIDO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          "sec-fetch-site": "same-origin",
        }),
        "/api/monitors"
      ).allowed
    ).toBe(true);

    // 5. Sec-Fetch-Site: cross-site -> SEMPRE BLOQUEADO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          origin: "https://radarofertas.vercel.app",
          "sec-fetch-site": "cross-site",
        }),
        "/api/monitors"
      ).allowed
    ).toBe(false);

    // 6. Origin: null -> BLOQUEADO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          origin: "null",
        }),
        "/api/monitors"
      ).allowed
    ).toBe(false);

    // 7. Webhook sem Origin -> PERMITIDO (usa HMAC próprio)
    expect(
      validateCsrfProtection(
        new Headers({ host: "radarofertas.vercel.app" }),
        "/api/webhooks/payments"
      ).allowed
    ).toBe(true);

    // 8. Cron com Bearer sem cookie de sessão -> PERMITIDO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          authorization: "Bearer super-cron-secret",
        }),
        "/api/cron/check-prices"
      ).allowed
    ).toBe(true);

    // 9. Cron com Bearer falso + cookie de sessão + sem Origin -> BLOQUEADO
    expect(
      validateCsrfProtection(
        new Headers({
          host: "radarofertas.vercel.app",
          authorization: "Bearer fake",
          cookie: "radar_ofertas_session=eyJ...",
        }),
        "/api/cron/check-prices"
      ).allowed
    ).toBe(false);
  });

  it("prioriza x-vercel-forwarded-for > cf-connecting-ip > x-real-ip > x-forwarded-for em getClientIp", () => {
    const reqVercel = new Request("https://radarofertas.vercel.app/api/auth/login", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.10, 10.0.0.1",
        "cf-connecting-ip": "198.51.100.20",
        "x-real-ip": "192.0.2.30",
        "x-forwarded-for": "1.2.3.4",
      },
    });
    expect(getClientIp(reqVercel)).toBe("203.0.113.10");

    const reqCloudflare = new Request("https://radarofertas.vercel.app/api/auth/login", {
      headers: {
        "cf-connecting-ip": "198.51.100.20",
        "x-real-ip": "192.0.2.30",
        "x-forwarded-for": "1.2.3.4",
      },
    });
    expect(getClientIp(reqCloudflare)).toBe("198.51.100.20");

    const reqRealIp = new Request("https://radarofertas.vercel.app/api/auth/login", {
      headers: {
        "x-real-ip": "192.0.2.30",
        "x-forwarded-for": "1.2.3.4",
      },
    });
    expect(getClientIp(reqRealIp)).toBe("192.0.2.30");

    const reqForwarded = new Request("https://radarofertas.vercel.app/api/auth/login", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      },
    });
    expect(getClientIp(reqForwarded)).toBe("1.2.3.4");

    const reqEmpty = new Request("https://radarofertas.vercel.app/api/auth/login");
    expect(getClientIp(reqEmpty)).toBe("127.0.0.1");
  });
});
