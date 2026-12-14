import { prisma } from "@/lib/db";
import { requirePageAdmin } from "@/lib/auth/guards";
import {
  CLICK_SOURCE_LABELS,
  ESTIMATED_CONVERSION_RATE,
  type AffiliateClickSource,
} from "@/lib/affiliates/analytics";
import { formatShortDateBR } from "@/lib/utils";
import { AnalyticsClient } from "@/components/admin/analytics-client";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requirePageAdmin();

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);

  const [allClicks30d, totalClicksAllTime, topProducts] = await Promise.all([
    prisma.affiliateClickEvent.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      include: {
        product: {
          select: { id: true, title: true, marketplace: true, currentPriceCents: true },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.affiliateClickEvent.count(),
    prisma.product.findMany({
      where: { clickCount: { gt: 0 } },
      orderBy: { clickCount: "desc" },
      take: 10,
      select: {
        id: true,
        title: true,
        marketplace: true,
        currentPriceCents: true,
        clickCount: true,
      },
    }),
  ]);

  // Série diária dos últimos 14 dias
  const dayBuckets = new Map<
    string,
    { label: string; MERCADO_LIVRE: number; AMAZON: number; SHOPEE: number; total: number }
  >();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, {
      label: formatShortDateBR(d),
      MERCADO_LIVRE: 0,
      AMAZON: 0,
      SHOPEE: 0,
      total: 0,
    });
  }

  const byMarketplace: Record<
    string,
    { clicks: number; potentialCommissionCents: number }
  > = {
    MERCADO_LIVRE: { clicks: 0, potentialCommissionCents: 0 },
    AMAZON: { clicks: 0, potentialCommissionCents: 0 },
    SHOPEE: { clicks: 0, potentialCommissionCents: 0 },
  };

  const bySource = new Map<
    string,
    { source: string; label: string; clicks: number; potentialCommissionCents: number }
  >();

  let totalPotentialCommission30dCents = 0;
  let clicksWithCoupon30d = 0;

  for (const ev of allClicks30d) {
    totalPotentialCommission30dCents += ev.estimatedCommissionCents;
    if (ev.couponCode) clicksWithCoupon30d++;

    if (!byMarketplace[ev.marketplace]) {
      byMarketplace[ev.marketplace] = { clicks: 0, potentialCommissionCents: 0 };
    }
    byMarketplace[ev.marketplace].clicks++;
    byMarketplace[ev.marketplace].potentialCommissionCents +=
      ev.estimatedCommissionCents;

    const srcKey = ev.source as AffiliateClickSource;
    const prevSrc = bySource.get(srcKey) ?? {
      source: srcKey,
      label: CLICK_SOURCE_LABELS[srcKey] ?? ev.source,
      clicks: 0,
      potentialCommissionCents: 0,
    };
    prevSrc.clicks++;
    prevSrc.potentialCommissionCents += ev.estimatedCommissionCents;
    bySource.set(srcKey, prevSrc);

    if (ev.createdAt >= fourteenDaysAgo) {
      const dayKey = ev.createdAt.toISOString().slice(0, 10);
      const bucket = dayBuckets.get(dayKey);
      if (bucket) {
        bucket.total++;
        if (ev.marketplace === "MERCADO_LIVRE") bucket.MERCADO_LIVRE++;
        else if (ev.marketplace === "AMAZON") bucket.AMAZON++;
        else if (ev.marketplace === "SHOPEE") bucket.SHOPEE++;
      }
    }
  }

  const sourceBreakdown = Array.from(bySource.values()).sort(
    (a, b) => b.clicks - a.clicks
  );

  const estimatedRevenue30dCents = Math.round(
    totalPotentialCommission30dCents * ESTIMATED_CONVERSION_RATE
  );

  return (
    <AnalyticsClient
      totalClicksAllTime={totalClicksAllTime}
      clicks30d={allClicks30d.length}
      clicksWithCoupon30d={clicksWithCoupon30d}
      totalPotentialCommission30dCents={totalPotentialCommission30dCents}
      estimatedRevenue30dCents={estimatedRevenue30dCents}
      conversionRatePercent={Math.round(ESTIMATED_CONVERSION_RATE * 100)}
      dailySeries={Array.from(dayBuckets.values())}
      marketplaceBreakdown={Object.entries(byMarketplace).map(
        ([marketplace, data]) => ({
          marketplace,
          clicks: data.clicks,
          potentialCommissionCents: data.potentialCommissionCents,
          estimatedRevenueCents: Math.round(
            data.potentialCommissionCents * ESTIMATED_CONVERSION_RATE
          ),
        })
      )}
      sourceBreakdown={sourceBreakdown}
      topProducts={topProducts}
    />
  );
}
