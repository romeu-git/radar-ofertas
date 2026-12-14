import { prisma } from "@/lib/db";
import {
  analyzePriceHistory,
  type PriceIntelligenceSummary,
} from "@/lib/intelligence/price-analytics";

const SNAPSHOT_WINDOW_DAYS = 90;

/**
 * Recalcula e materializa os indicadores de inteligência diretamente na tabela Product.
 * Usa agregação global (MIN/MAX/COUNT) + janela limitada de 90 dias para leitura O(1) no dashboard.
 */
export async function recomputeProductIntelligence(
  productId: string
): Promise<PriceIntelligenceSummary> {
  const windowStart = new Date(
    Date.now() - SNAPSHOT_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );

  const [windowSnapshots, agg, allTimeLowRow] = await Promise.all([
    prisma.priceSnapshot.findMany({
      where: {
        productId,
        checkedAt: { gte: windowStart },
      },
      orderBy: { checkedAt: "asc" },
      select: {
        priceCents: true,
        originalPriceCents: true,
        inStock: true,
        checkedAt: true,
      },
      take: 500,
    }),
    prisma.priceSnapshot.aggregate({
      where: { productId },
      _min: { priceCents: true },
      _max: { priceCents: true },
      _count: { id: true },
    }),
    prisma.priceSnapshot.findFirst({
      where: { productId },
      orderBy: [{ priceCents: "asc" }, { checkedAt: "asc" }],
      select: { priceCents: true, checkedAt: true },
    }),
  ]);

  const analysis = analyzePriceHistory(windowSnapshots);

  const allTimeLowCents =
    agg._min.priceCents ?? allTimeLowRow?.priceCents ?? analysis.allTimeLowCents;
  const allTimeHighCents = agg._max.priceCents ?? analysis.allTimeHighCents;
  const snapshotCount = agg._count.id;
  const allTimeLowAtDate = allTimeLowRow?.checkedAt ?? (analysis.allTimeLowAt ? new Date(analysis.allTimeLowAt) : null);

  const isAtAllTimeLow =
    snapshotCount >= 2 &&
    analysis.currentPriceCents > 0 &&
    analysis.currentPriceCents <= allTimeLowCents;

  const summary: PriceIntelligenceSummary = {
    ...analysis,
    allTimeLowCents,
    allTimeLowAt: allTimeLowAtDate ? allTimeLowAtDate.toISOString() : null,
    allTimeHighCents,
    isAtAllTimeLow,
    snapshotCount,
  };

  const sparklinePoints = windowSnapshots
    .slice(-14)
    .map((s) => s.priceCents);

  await prisma.product.update({
    where: { id: productId },
    data: {
      allTimeLowCents,
      allTimeLowAt: allTimeLowAtDate,
      allTimeHighCents,
      avg30dCents: summary.averagePriceCents,
      change30dPercent: summary.change30dPercent,
      discountVsAvgPercent: summary.discountVsAveragePercent,
      isAtAllTimeLow: summary.isAtAllTimeLow,
      isFakePromo: summary.fakePromo.isFakePromo,
      fakePromoSeverity: summary.fakePromo.severity,
      fakePromoReason: summary.fakePromo.reason,
      snapshotCount,
      sparklineJson: JSON.stringify(sparklinePoints),
    },
  });

  return summary;
}

export interface MaterializedProductRow {
  currentPriceCents: number;
  originalPriceCents: number | null;
  allTimeLowCents: number | null;
  allTimeLowAt: Date | null;
  allTimeHighCents: number | null;
  avg30dCents: number | null;
  change30dPercent: number | null;
  discountVsAvgPercent: number | null;
  isAtAllTimeLow: boolean;
  isFakePromo: boolean;
  fakePromoSeverity: string;
  fakePromoReason: string | null;
  snapshotCount: number;
}

/**
 * Converte colunas materializadas de Product em PriceIntelligenceSummary em O(1),
 * evitando carregar linhas de PriceSnapshot no dashboard.
 */
export function readMaterializedIntelligence(
  product: MaterializedProductRow
): PriceIntelligenceSummary {
  const severity =
    product.fakePromoSeverity === "HIGH" ||
    product.fakePromoSeverity === "WARNING"
      ? product.fakePromoSeverity
      : "NONE";

  return {
    currentPriceCents: product.currentPriceCents,
    originalPriceCents: product.originalPriceCents,
    allTimeLowCents: product.allTimeLowCents ?? product.currentPriceCents,
    allTimeLowAt: product.allTimeLowAt ? product.allTimeLowAt.toISOString() : null,
    allTimeHighCents: product.allTimeHighCents ?? product.currentPriceCents,
    averagePriceCents: product.avg30dCents ?? product.currentPriceCents,
    change30dPercent: product.change30dPercent,
    discountVsAveragePercent: product.discountVsAvgPercent,
    isAtAllTimeLow: product.isAtAllTimeLow,
    fakePromo: {
      isFakePromo: product.isFakePromo,
      severity,
      reason: product.fakePromoReason,
    },
    snapshotCount: product.snapshotCount,
  };
}

export async function backfillAllProductsIntelligence(): Promise<number> {
  const products = await prisma.product.findMany({ select: { id: true } });
  for (const p of products) {
    await recomputeProductIntelligence(p.id);
  }
  return products.length;
}
