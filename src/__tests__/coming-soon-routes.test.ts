import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireApiUser, mockMonitorCount } = vi.hoisted(() => ({
  mockRequireApiUser: vi.fn(),
  mockMonitorCount: vi.fn(),
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: mockRequireApiUser,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    priceMonitor: {
      count: mockMonitorCount,
    },
  },
}));

import { POST as previewPost } from "@/app/api/products/preview/route";
import { POST as monitorsPost } from "@/app/api/monitors/route";
import { POST as bulkMonitorsPost } from "@/app/api/monitors/bulk/route";

describe("Rotas de API — Amazon/Shopee com USE_MOCK_SCRAPERS='false' retornam 422 'Em breve' (nunca 500)", () => {
  const originalUseMock = process.env.USE_MOCK_SCRAPERS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.USE_MOCK_SCRAPERS = "false";
    mockRequireApiUser.mockResolvedValue({
      user: {
        userId: "user-1",
        email: "tester@radarofertas.com.br",
        name: "Testador",
        role: "USER",
        plan: "FREE",
      },
      error: null,
    });
    mockMonitorCount.mockResolvedValue(0);
  });

  afterEach(() => {
    if (originalUseMock === undefined) delete process.env.USE_MOCK_SCRAPERS;
    else process.env.USE_MOCK_SCRAPERS = originalUseMock;
  });

  it("POST /api/products/preview retorna HTTP 422 com aviso amigável 'Em breve' para Amazon e Shopee", async () => {
    const amzReq = new Request("https://radarofertas.vercel.app/api/products/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://www.amazon.com.br/dp/B0CFPWLGF2" }),
    });
    const amzRes = await previewPost(amzReq);
    const amzBody = await amzRes.json();
    expect(amzRes.status).toBe(422);
    expect(amzBody.comingSoon).toBe(true);
    expect(amzBody.code).toBe("MARKETPLACE_COMING_SOON");
    expect(amzBody.marketplace).toBe("AMAZON");
    expect(amzBody.error).toMatch(/Em breve/i);

    const shopeeReq = new Request("https://radarofertas.vercel.app/api/products/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://shopee.com.br/Fone-QCY-T13-i.482910344.23948102934",
      }),
    });
    const shopeeRes = await previewPost(shopeeReq);
    const shopeeBody = await shopeeRes.json();
    expect(shopeeRes.status).toBe(422);
    expect(shopeeBody.comingSoon).toBe(true);
    expect(shopeeBody.marketplace).toBe("SHOPEE");
    expect(shopeeBody.error).toMatch(/Em breve/i);
  });

  it("POST /api/monitors retorna HTTP 422 (nunca 500) com aviso amigável 'Em breve' para Amazon e Shopee", async () => {
    const amzReq = new Request("https://radarofertas.vercel.app/api/monitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://www.amazon.com.br/dp/B0CFPWLGF2",
        targetPriceReais: 599,
        alertChannel: "TELEGRAM",
      }),
    });
    const amzRes = await monitorsPost(amzReq);
    const amzBody = await amzRes.json();
    expect(amzRes.status).toBe(422);
    expect(amzBody.comingSoon).toBe(true);
    expect(amzBody.code).toBe("MARKETPLACE_COMING_SOON");
    expect(amzBody.error).toMatch(/Em breve/i);

    const shopeeReq = new Request("https://radarofertas.vercel.app/api/monitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: "https://shopee.com.br/product/482910344/23948102934",
        targetPriceReais: 149,
        alertChannel: "TELEGRAM",
      }),
    });
    const shopeeRes = await monitorsPost(shopeeReq);
    const shopeeBody = await shopeeRes.json();
    expect(shopeeRes.status).toBe(422);
    expect(shopeeBody.comingSoon).toBe(true);
    expect(shopeeBody.marketplace).toBe("SHOPEE");
    expect(shopeeBody.error).toMatch(/Em breve/i);
  });

  it("bloqueia encurtadores Amazon/Shopee (amzn.to, s.shopee.com.br) ANTES de disparar fetch externo", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    try {
      // 1. POST /api/products/preview com s.shopee.com.br
      const previewRes = await previewPost(
        new Request("https://radarofertas.vercel.app/api/products/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: "https://s.shopee.com.br/3AbCdEf" }),
        })
      );
      const previewBody = await previewRes.json();
      expect(previewRes.status).toBe(422);
      expect(previewBody.comingSoon).toBe(true);
      expect(previewBody.marketplace).toBe("SHOPEE");
      expect(previewBody.error).toMatch(/Em breve/i);

      // 2. POST /api/monitors com amzn.to
      const monitorRes = await monitorsPost(
        new Request("https://radarofertas.vercel.app/api/monitors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: "https://amzn.to/4abcdef",
            targetPriceReais: 299,
            alertChannel: "TELEGRAM",
          }),
        })
      );
      const monitorBody = await monitorRes.json();
      expect(monitorRes.status).toBe(422);
      expect(monitorBody.comingSoon).toBe(true);
      expect(monitorBody.marketplace).toBe("AMAZON");
      expect(monitorBody.error).toMatch(/Em breve/i);

      // 3. POST /api/monitors/bulk com amzn.to + s.shopee.com.br
      const bulkRes = await bulkMonitorsPost(
        new Request("https://radarofertas.vercel.app/api/monitors/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            urlsText: "https://amzn.to/4abcdef\nhttps://s.shopee.com.br/3AbCdEf",
            alertChannel: "TELEGRAM",
          }),
        })
      );
      const bulkBody = await bulkRes.json();
      expect(bulkRes.status).toBe(200);
      expect(bulkBody.invalidCount).toBe(2);
      expect(bulkBody.results[0]).toMatchObject({
        marketplace: "AMAZON",
        reason: expect.stringMatching(/Em breve/i),
      });
      expect(bulkBody.results[1]).toMatchObject({
        marketplace: "SHOPEE",
        reason: expect.stringMatching(/Em breve/i),
      });

      // Nenhum fetch externo deve ter sido disparado para expandir encurtadores indisponíveis
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
