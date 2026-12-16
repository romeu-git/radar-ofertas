import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockFindMany,
  mockSnapshotCreate,
  mockProductUpdate,
  mockBroadcastFindFirst,
  mockBroadcastCreate,
  mockPriceCheckRunCreate,
  mockGetMarketplaceAdapter,
  mockRecomputeIntelligence,
  mockDispatchMonitorAlert,
  mockDispatchRestockAlert,
} = vi.hoisted(() => ({
  mockFindMany: vi.fn(),
  mockSnapshotCreate: vi.fn(),
  mockProductUpdate: vi.fn(),
  mockBroadcastFindFirst: vi.fn(),
  mockBroadcastCreate: vi.fn(),
  mockPriceCheckRunCreate: vi.fn(),
  mockGetMarketplaceAdapter: vi.fn(),
  mockRecomputeIntelligence: vi.fn(),
  mockDispatchMonitorAlert: vi.fn(),
  mockDispatchRestockAlert: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    product: {
      findMany: mockFindMany,
      update: mockProductUpdate,
    },
    priceSnapshot: {
      create: mockSnapshotCreate,
    },
    broadcastOffer: {
      findFirst: mockBroadcastFindFirst,
      create: mockBroadcastCreate,
    },
    priceCheckRun: {
      create: mockPriceCheckRunCreate,
    },
  },
}));

vi.mock("@/lib/marketplaces/registry", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/marketplaces/registry")
  >("@/lib/marketplaces/registry");
  return {
    ...actual,
    getMarketplaceAdapter: mockGetMarketplaceAdapter,
  };
});

vi.mock("@/lib/intelligence/materialize", () => ({
  recomputeProductIntelligence: mockRecomputeIntelligence,
}));

vi.mock("@/lib/notifications/dispatcher", () => ({
  dispatchMonitorAlert: mockDispatchMonitorAlert,
  dispatchRestockAlert: mockDispatchRestockAlert,
}));

import {
  MAX_PRODUCTS_PER_RUN,
  runPriceCheckJob,
} from "@/lib/jobs/check-prices.service";

describe("Cron check-prices.service — resiliência e query enxuta Neon/Vercel", () => {
  const originalUseMock = process.env.USE_MOCK_SCRAPERS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.USE_MOCK_SCRAPERS = "true";
    mockPriceCheckRunCreate.mockResolvedValue({ id: "run-1" });
    mockSnapshotCreate.mockResolvedValue({ id: "snap-1" });
    mockProductUpdate.mockResolvedValue({});
    mockBroadcastFindFirst.mockResolvedValue(null);
    mockBroadcastCreate.mockResolvedValue({ id: "bo-1" });
    mockRecomputeIntelligence.mockResolvedValue({
      currentPriceCents: 19900,
      allTimeLowCents: 18000,
      allTimeLowAt: null,
      allTimeHighCents: 25000,
      averagePriceCents: 22000,
      discountVsAveragePercent: 9.5,
      change30dPercent: -5,
      isAtAllTimeLow: false,
      fakePromo: { isFakePromo: false, severity: "NONE", reason: null },
      snapshotCount: 5,
    });
    mockDispatchMonitorAlert.mockResolvedValue({ outcome: "SKIPPED_CONDITION" });
    mockDispatchRestockAlert.mockResolvedValue({ outcome: "SKIPPED_CONDITION" });
  });

  afterEach(() => {
    if (originalUseMock === undefined) delete process.env.USE_MOCK_SCRAPERS;
    else process.env.USE_MOCK_SCRAPERS = originalUseMock;
  });

  it("ordena por lastCheckedAt asc, limita a 20 itens com select enxuto e isola falha de 1 produto sem abortar o lote", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockFindMany.mockResolvedValue([
      {
        id: "prod-fail",
        marketplace: "MERCADO_LIVRE",
        externalId: "MLB111111111",
        canonicalUrl: "https://www.mercadolivre.com.br/p/MLB111111111",
        title: "Produto com Erro API",
        imageUrl: null,
        sellerName: "Loja A",
        currentPriceCents: 30000,
        originalPriceCents: null,
        inStock: true,
        monitors: [{ id: "mon-1", notifyOnRestock: true }],
      },
      {
        id: "prod-ok",
        marketplace: "MERCADO_LIVRE",
        externalId: "MLB222222222",
        canonicalUrl: "https://www.mercadolivre.com.br/p/MLB222222222",
        title: "Produto Saudável",
        imageUrl: "https://img.example/ok.jpg",
        sellerName: "Loja B",
        currentPriceCents: 21000,
        originalPriceCents: 24000,
        inStock: true,
        monitors: [{ id: "mon-2", notifyOnRestock: true }],
      },
    ]);

    mockGetMarketplaceAdapter.mockReturnValue({
      marketplace: "MERCADO_LIVRE",
      isMock: false,
      fetchProduct: vi.fn().mockImplementation(async (normalized: { externalId: string }) => {
        if (normalized.externalId === "MLB111111111") {
          throw new Error("MercadoLivreAdapter retornou HTTP 503");
        }
        return {
          marketplace: "MERCADO_LIVRE",
          externalId: normalized.externalId,
          canonicalUrl: "https://www.mercadolivre.com.br/p/MLB222222222",
          title: "Produto Saudável",
          imageUrl: "https://img.example/ok.jpg",
          priceCents: 19900,
          originalPriceCents: 24000,
          inStock: true,
          sellerName: "Loja B",
          priceSource: "LIVE_API",
          checkedAt: new Date("2026-12-16T10:00:00Z"),
        };
      }),
    });

    try {
      const summary = await runPriceCheckJob({
        triggerSource: "CRON",
        simulationMode: "NONE",
      });

      // Valida consulta enxuta: orderBy lastCheckedAt asc, take 20 e select explícito (sem include)
      expect(MAX_PRODUCTS_PER_RUN).toBe(20);
      expect(mockFindMany).toHaveBeenCalledTimes(1);
      const findManyArg = mockFindMany.mock.calls[0][0];
      expect(findManyArg.orderBy).toEqual({ lastCheckedAt: "asc" });
      expect(findManyArg.take).toBe(20);
      expect(findManyArg.include).toBeUndefined();
      expect(findManyArg.select).toBeDefined();
      expect(findManyArg.select.sparklineJson).toBeUndefined();
      expect(findManyArg.select.fakePromoReason).toBeUndefined();
      expect(findManyArg.select.monitors).toEqual({
        where: { isActive: true },
        select: { id: true, notifyOnRestock: true },
      });

      // Valida que o erro do 1o produto NÃO abortou o 2o produto
      expect(summary.productsChecked).toBe(2);
      expect(summary.snapshotsCreated).toBe(1);
      expect(summary.failedCount).toBe(1);
      expect(summary.details).toHaveLength(1);
      expect(summary.details[0].productId).toBe("prod-ok");
      expect(summary.details[0].newPriceCents).toBe(19900);
      expect(summary.errors).toEqual([
        {
          productId: "prod-fail",
          title: "Produto com Erro API",
          marketplace: "MERCADO_LIVRE",
          error: "MercadoLivreAdapter retornou HTTP 503",
        },
      ]);

      // Apenas o produto saudável gravou snapshot e atualizou lastCheckedAt
      expect(mockSnapshotCreate).toHaveBeenCalledTimes(1);
      expect(mockProductUpdate).toHaveBeenCalledTimes(1);
      expect(mockProductUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "prod-ok" } })
      );
      expect(mockPriceCheckRunCreate).toHaveBeenCalledTimes(1);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("evita starvation no cron live (USE_MOCK_SCRAPERS='false') filtrando apenas marketplaces disponíveis", async () => {
    process.env.USE_MOCK_SCRAPERS = "false";
    mockFindMany.mockResolvedValue([]);

    await runPriceCheckJob({
      triggerSource: "CRON",
      simulationMode: "NONE",
    });

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { marketplace: { in: ["MERCADO_LIVRE"] } },
        orderBy: { lastCheckedAt: "asc" },
        take: 20,
      })
    );

    mockFindMany.mockClear();

    // Chamada direcionada por productId mantém filtro por id
    await runPriceCheckJob({
      productId: "prod-especifico",
      triggerSource: "MANUAL_ADMIN",
    });

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "prod-especifico" },
        orderBy: { lastCheckedAt: "asc" },
        take: 20,
      })
    );
  });
});
