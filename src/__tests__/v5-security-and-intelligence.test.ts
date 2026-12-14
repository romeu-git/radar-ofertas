import { describe, expect, it, vi } from "vitest";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";
import {
  isShortMarketplaceUrl,
  resolveShortMarketplaceUrl,
} from "@/lib/marketplaces/short-link-resolver";
import { UnsupportedMarketplaceUrlError } from "@/lib/marketplaces/url-parser";

describe("Score de Decisão 'Comprar Agora vs. Esperar' (0–100)", () => {
  it("retorna BUY_NOW (>=80) quando está na mínima histórica com cupom ativo", () => {
    const res = computeBuySignal({
      currentPriceCents: 100000,
      effectivePriceCents: 88000,
      allTimeLowCents: 95000,
      average30dCents: 115000,
      isAtAllTimeLow: true,
      isFakePromo: false,
      inStock: true,
      couponDiscountCents: 12000,
    });

    expect(res.verdict).toBe("BUY_NOW");
    expect(res.score).toBeGreaterThanOrEqual(85);
    expect(res.tone).toBe("emerald");
  });

  it("impõe veto absoluto (AVOID, score 12) para falsa promoção mesmo com cupom", () => {
    const res = computeBuySignal({
      currentPriceCents: 100000,
      effectivePriceCents: 85000,
      allTimeLowCents: 70000,
      average30dCents: 80000,
      isAtAllTimeLow: false,
      isFakePromo: true,
      inStock: true,
      couponDiscountCents: 15000,
    });

    expect(res.verdict).toBe("AVOID");
    expect(res.score).toBe(12);
    expect(res.tone).toBe("crimson");
  });

  it("retorna OUT_OF_STOCK (score 0) quando produto está esgotado", () => {
    const res = computeBuySignal({
      currentPriceCents: 50000,
      allTimeLowCents: 50000,
      average30dCents: 60000,
      isAtAllTimeLow: true,
      isFakePromo: false,
      inStock: false,
    });

    expect(res.verdict).toBe("OUT_OF_STOCK");
    expect(res.score).toBe(0);
  });

  it("recomenda aguardar ou evitar quando o preço está muito acima da média e da mínima", () => {
    const res = computeBuySignal({
      currentPriceCents: 150000,
      allTimeLowCents: 100000,
      average30dCents: 120000,
      isAtAllTimeLow: false,
      isFakePromo: false,
      inStock: true,
    });

    expect(["WAIT", "AVOID"]).toContain(res.verdict);
    expect(res.score).toBeLessThan(40);
  });
});

describe("Resolvedor Anti-SSRF de Links Encurtados (amzn.to, shope.ee, meli.la)", () => {
  it("identifica apenas domínios encurtadores HTTPS oficiais", () => {
    expect(isShortMarketplaceUrl("https://amzn.to/4abcdef")).toBe(true);
    expect(isShortMarketplaceUrl("https://br.shp.ee/xyz123")).toBe(true);
    expect(isShortMarketplaceUrl("https://meli.la/1AbCdEf")).toBe(true);
    expect(isShortMarketplaceUrl("http://amzn.to/4abcdef")).toBe(false);
    expect(isShortMarketplaceUrl("https://bit.ly/evil")).toBe(false);
    expect(isShortMarketplaceUrl("https://www.amazon.com.br/dp/B09HM94VDS")).toBe(false);
  });

  it("não dispara fetch para URLs que já estão expandidas", async () => {
    const mockFetch = vi.fn();
    const res = await resolveShortMarketplaceUrl(
      "https://www.amazon.com.br/dp/B09HM94VDS",
      mockFetch as unknown as typeof fetch
    );
    expect(res.expanded).toBe(false);
    expect(res.hops).toBe(0);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("expande link curto amzn.to legítimo até o produto oficial da Amazon Brasil", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 301,
        headers: {
          location: "https://www.amazon.com.br/dp/B09HM94VDS?tag=old-20",
        },
      })
    );

    const res = await resolveShortMarketplaceUrl(
      "https://amzn.to/4valid1",
      mockFetch as unknown as typeof fetch
    );

    expect(res.expanded).toBe(true);
    expect(res.hops).toBe(1);
    expect(res.resolvedUrl).toBe(
      "https://www.amazon.com.br/dp/B09HM94VDS?tag=old-20"
    );
  });

  it("bloqueia redirecionamento SSRF/malicioso para metadata IP ou domínio externo", async () => {
    const ssrfFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location: "http://169.254.169.254/latest/meta-data/",
        },
      })
    );

    await expect(
      resolveShortMarketplaceUrl(
        "https://amzn.to/4evilssrf",
        ssrfFetch as unknown as typeof fetch
      )
    ).rejects.toThrow(UnsupportedMarketplaceUrlError);

    const phishFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: {
          location: "https://amazon.com.br.evil-domain.com/dp/B09HM94VDS",
        },
      })
    );

    await expect(
      resolveShortMarketplaceUrl(
        "https://amzn.to/4evilphish",
        phishFetch as unknown as typeof fetch
      )
    ).rejects.toThrow(UnsupportedMarketplaceUrlError);
  });
});
