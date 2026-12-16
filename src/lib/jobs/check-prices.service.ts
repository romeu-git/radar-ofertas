import { prisma } from "@/lib/db";
import { getEnvConfig } from "@/lib/env";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { formatBroadcastPost } from "@/lib/broadcasts/formatter";
import { recomputeProductIntelligence } from "@/lib/intelligence/materialize";
import {
  getAvailableMarketplaces,
  getMarketplaceAdapter,
} from "@/lib/marketplaces/registry";
import type { MarketplaceId, SimulationMode } from "@/lib/marketplaces/types";
import {
  dispatchMonitorAlert,
  dispatchRestockAlert,
} from "@/lib/notifications/dispatcher";

export const MAX_PRODUCTS_PER_RUN = 20;

export interface CheckPricesOptions {
  productId?: string;
  simulationMode?: SimulationMode;
  triggerSource?: "CRON" | "MANUAL_ADMIN" | "SIMULATION";
  bypassCooldown?: boolean;
}

export interface ProductCheckOutcome {
  productId: string;
  title: string;
  marketplace: string;
  previousPriceCents: number;
  newPriceCents: number;
  deltaPercent: number;
  isHistoricalLow: boolean;
  isFakePromo: boolean;
  restocked: boolean;
  alertsSent: number;
  alertsSkipped: number;
  broadcastQueued: boolean;
}

export interface ProductCheckError {
  productId: string;
  title: string;
  marketplace: string;
  error: string;
}

export interface CheckPricesRunSummary {
  runId: string;
  productsChecked: number;
  snapshotsCreated: number;
  failedCount: number;
  alertsTriggered: number;
  alertsSkipped: number;
  restocksDetected: number;
  broadcastsQueued: number;
  durationMs: number;
  details: ProductCheckOutcome[];
  errors: ProductCheckError[];
}

export async function runPriceCheckJob(
  options: CheckPricesOptions = {}
): Promise<CheckPricesRunSummary> {
  const startedAt = Date.now();
  const simulationMode = options.simulationMode ?? "REALISTIC_JITTER";
  const triggerSource = options.triggerSource ?? "MANUAL_ADMIN";

  // Query enxuta (Neon PostgreSQL + Vercel serverless): seleciona apenas colunas necessárias,
  // prioriza itens verificados há mais tempo, limita a 20 produtos por execução e, em modo live
  // (USE_MOCK_SCRAPERS="false"), filtra apenas marketplaces disponíveis para evitar starvation
  // da fila por itens Amazon/Shopee ("Em breve") que não atualizam lastCheckedAt.
  const where = options.productId
    ? { id: options.productId }
    : getEnvConfig().useMockScrapers
      ? undefined
      : { marketplace: { in: getAvailableMarketplaces() } };

  const products = await prisma.product.findMany({
    where,
    orderBy: { lastCheckedAt: "asc" },
    take: MAX_PRODUCTS_PER_RUN,
    select: {
      id: true,
      marketplace: true,
      externalId: true,
      canonicalUrl: true,
      title: true,
      imageUrl: true,
      sellerName: true,
      currentPriceCents: true,
      originalPriceCents: true,
      inStock: true,
      monitors: {
        where: { isActive: true },
        select: {
          id: true,
          notifyOnRestock: true,
        },
      },
    },
  });

  let snapshotsCreated = 0;
  let failedCount = 0;
  let alertsTriggered = 0;
  let alertsSkipped = 0;
  let restocksDetected = 0;
  let broadcastsQueued = 0;
  const details: ProductCheckOutcome[] = [];
  const errors: ProductCheckError[] = [];

  for (const product of products) {
    try {
      const marketplace = product.marketplace as MarketplaceId;
      const adapter = getMarketplaceAdapter(marketplace);
      const previousInStock = product.inStock;

      const metadata = await adapter.fetchProduct(
        {
          marketplace,
          externalId: product.externalId,
          resourceType: product.canonicalUrl.includes("/p/") ? "CATALOG" : "ITEM",
          canonicalUrl: product.canonicalUrl,
          originalUrl: product.canonicalUrl,
          strippedParams: [],
        },
        {
          existingTitle: product.title,
          existingImageUrl: product.imageUrl,
          existingSellerName: product.sellerName,
          previousPriceCents: product.currentPriceCents,
          previousOriginalPriceCents: product.originalPriceCents,
          simulationMode,
        }
      );

      const previousPriceCents = product.currentPriceCents;

      // 1. Gravar snapshot imutável
      await prisma.priceSnapshot.create({
        data: {
          productId: product.id,
          priceCents: metadata.priceCents,
          originalPriceCents: metadata.originalPriceCents,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          checkedAt: metadata.checkedAt,
        },
      });
      snapshotsCreated += 1;

      // 2. Atualizar estado atual do produto
      await prisma.product.update({
        where: { id: product.id },
        data: {
          currentPriceCents: metadata.priceCents,
          originalPriceCents: metadata.originalPriceCents,
          inStock: metadata.inStock,
          sellerName: metadata.sellerName,
          priceSource: metadata.priceSource,
          lastCheckedAt: metadata.checkedAt,
        },
      });

      // 3. Recalcular e materializar inteligência de histórico em O(1) na tabela Product
      const intelligence = await recomputeProductIntelligence(product.id);

      // 4. Avaliar gatilhos de volta ao estoque (OUT_OF_STOCK -> IN_STOCK) e de preço
      let productAlertsSent = 0;
      let productAlertsSkipped = 0;
      const restocked =
        (!previousInStock && metadata.inStock) ||
        simulationMode === "SIMULATE_RESTOCK";

      if (restocked) {
        restocksDetected += 1;
      }

      for (const monitor of product.monitors) {
        if (restocked && monitor.notifyOnRestock) {
          const restockRes = await dispatchRestockAlert({
            monitorId: monitor.id,
          });
          if (restockRes.outcome === "SENT" || restockRes.outcome === "MOCK_SENT") {
            productAlertsSent += 1;
            alertsTriggered += 1;
          }
        }

        const dispatch = await dispatchMonitorAlert({
          monitorId: monitor.id,
          isHistoricalLow: intelligence.isAtAllTimeLow,
          bypassCooldown: options.bypassCooldown,
        });

        if (dispatch.outcome === "SENT" || dispatch.outcome === "MOCK_SENT") {
          productAlertsSent += 1;
          alertsTriggered += 1;
        } else if (dispatch.outcome === "SKIPPED_COOLDOWN") {
          productAlertsSkipped += 1;
          alertsSkipped += 1;
        }
      }

      // 5. Detectar queda real para a Central de Grupos (exclui falsas promoções)
      const dropVsPrevPercent =
        previousPriceCents > 0
          ? ((previousPriceCents - metadata.priceCents) / previousPriceCents) * 100
          : 0;
      const dropVsAvgPercent = intelligence.discountVsAveragePercent ?? 0;

      let broadcastQueued = false;
      const isRealDeal =
        metadata.inStock &&
        !intelligence.fakePromo.isFakePromo &&
        (dropVsPrevPercent >= 10 ||
          dropVsAvgPercent >= 12 ||
          intelligence.isAtAllTimeLow);

      if (isRealDeal && metadata.priceCents < previousPriceCents) {
        const existingPending = await prisma.broadcastOffer.findFirst({
          where: {
            productId: product.id,
            status: "PENDING",
            promoPriceCents: metadata.priceCents,
          },
          select: { id: true },
        });

        if (!existingPending) {
          const referenceOriginal = Math.max(
            previousPriceCents,
            metadata.originalPriceCents ?? previousPriceCents,
            intelligence.averagePriceCents
          );
          const discountPercent = Number(
            (
              ((referenceOriginal - metadata.priceCents) / referenceOriginal) *
              100
            ).toFixed(1)
          );
          const { affiliateUrl } = rewriteToAffiliateUrl(product.canonicalUrl);
          const formattedMessage = formatBroadcastPost({
            marketplace: product.marketplace,
            title: product.title,
            originalPriceCents: referenceOriginal,
            promoPriceCents: metadata.priceCents,
            discountPercent,
            affiliateUrl,
            productId: product.id,
            isHistoricalLow: intelligence.isAtAllTimeLow,
          });

          await prisma.broadcastOffer.create({
            data: {
              productId: product.id,
              source: "AUTO_DROP",
              marketplace: product.marketplace,
              title: product.title,
              imageUrl: product.imageUrl,
              originalPriceCents: referenceOriginal,
              promoPriceCents: metadata.priceCents,
              discountPercent,
              affiliateUrl,
              isHistoricalLow: intelligence.isAtAllTimeLow,
              isFakePromoFlagged: intelligence.fakePromo.isFakePromo,
              formattedMessage,
              status: "PENDING",
            },
          });
          broadcastQueued = true;
          broadcastsQueued += 1;
        }
      }

      const deltaPercent =
        previousPriceCents > 0
          ? Number(
              (
                ((metadata.priceCents - previousPriceCents) / previousPriceCents) *
                100
              ).toFixed(1)
            )
          : 0;

      details.push({
        productId: product.id,
        title: product.title,
        marketplace: product.marketplace,
        previousPriceCents,
        newPriceCents: metadata.priceCents,
        deltaPercent,
        isHistoricalLow: intelligence.isAtAllTimeLow,
        isFakePromo: intelligence.fakePromo.isFakePromo,
        restocked,
        alertsSent: productAlertsSent,
        alertsSkipped: productAlertsSkipped,
        broadcastQueued,
      });
    } catch (err) {
      failedCount += 1;
      const errorMessage =
        err instanceof Error ? err.message : "Erro desconhecido ao verificar produto.";
      console.error(
        `[check-prices] Falha ao verificar produto ${product.id} (${product.marketplace}): ${errorMessage}`
      );
      errors.push({
        productId: product.id,
        title: product.title,
        marketplace: product.marketplace,
        error: errorMessage,
      });
    }
  }

  const durationMs = Date.now() - startedAt;

  const run = await prisma.priceCheckRun.create({
    data: {
      triggerSource,
      simulationMode,
      productsChecked: products.length,
      snapshotsCreated,
      alertsTriggered,
      alertsSkipped,
      broadcastsQueued,
      durationMs,
    },
    select: { id: true },
  });

  return {
    runId: run.id,
    productsChecked: products.length,
    snapshotsCreated,
    failedCount,
    alertsTriggered,
    alertsSkipped,
    restocksDetected,
    broadcastsQueued,
    durationMs,
    details,
    errors,
  };
}
