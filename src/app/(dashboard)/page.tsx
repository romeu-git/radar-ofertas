import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";
import { readMaterializedIntelligence } from "@/lib/intelligence/materialize";
import {
  calculateCouponDiscount,
  findBestCouponForOffer,
  rankCanonicalProductOffers,
} from "@/lib/intelligence/best-deal";
import { computeBuySignal } from "@/lib/intelligence/buy-signal";
import {
  DashboardClient,
  type DashboardMonitorItem,
} from "@/components/dashboard/dashboard-client";
import type { ProductSeriesDTO } from "@/components/dashboard/multi-product-chart";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser();

  const [
    dbUserPrefs,
    monitors,
    activeCoupons,
    allCoupons,
    canonicals,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { chartSelectedIdsJson: true },
    }),
    prisma.priceMonitor.findMany({
      where: { userId: user.id },
      include: {
        product: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
    }),
    prisma.coupon.findMany(),
    prisma.canonicalProduct.findMany({
      include: { listings: true },
    }),
  ]);

  let savedChartIds: string[] | null = null;
  if (dbUserPrefs?.chartSelectedIdsJson) {
    try {
      const parsed = JSON.parse(dbUserPrefs.chartSelectedIdsJson);
      if (Array.isArray(parsed)) {
        savedChartIds = parsed.filter((x): x is string => typeof x === "string");
      }
    } catch {
      savedChartIds = null;
    }
  }

  const monitoredProductIds = monitors.map((m) => m.productId);
  const thirtyDaysAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);

  const [recentSnapshots, userClicks] = await Promise.all([
    monitoredProductIds.length > 0
      ? prisma.priceSnapshot.findMany({
          where: {
            productId: { in: monitoredProductIds },
            checkedAt: { gte: thirtyDaysAgo },
          },
          select: {
            productId: true,
            priceCents: true,
            checkedAt: true,
          },
          orderBy: { checkedAt: "asc" },
          take: 2500,
        })
      : Promise.resolve([]),
    monitoredProductIds.length > 0
      ? prisma.affiliateClickEvent.findMany({
          where: { productId: { in: monitoredProductIds } },
          include: {
            product: {
              select: {
                currentPriceCents: true,
                originalPriceCents: true,
                category: true,
                isFakePromo: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 500,
        })
      : Promise.resolve([]),
  ]);

  // Calcula economia REAL obtida nos cliques feitos usando links/cupons da plataforma
  const couponByCode = new Map(
    allCoupons.map((c) => [`${c.marketplace}:${c.code.toUpperCase()}`, c])
  );
  let realizedSavingsCents = 0;
  let discountedClicksCount = 0;

  for (const click of userClicks) {
    let clickSaving = 0;
    const basePriceCents =
      click.priceAtClickCents > 0
        ? click.priceAtClickCents
        : click.product.currentPriceCents;
    if (click.couponCode) {
      const matchedCoupon = couponByCode.get(
        `${click.marketplace}:${click.couponCode.toUpperCase()}`
      );
      if (matchedCoupon) {
        const sim = calculateCouponDiscount(
          basePriceCents,
          { ...matchedCoupon, isActive: true, expiresAt: null },
          click.product.category
        );
        clickSaving += sim.discountCents;
      }
    }
    if (
      !click.product.isFakePromo &&
      click.product.originalPriceCents &&
      click.product.originalPriceCents > basePriceCents
    ) {
      clickSaving += click.product.originalPriceCents - basePriceCents;
    }
    if (clickSaving > 0) {
      realizedSavingsCents += clickSaving;
      discountedClicksCount += 1;
    }
  }

  // Identifica vencedores de Melhor Preço Efetivo
  const bestEffectiveProductIds = new Set<string>();
  const rankedComparisons = canonicals
    .filter((c) => c.listings.length > 0)
    .map((c) => rankCanonicalProductOffers(c, c.listings, activeCoupons))
    .filter((r) => r.winner !== null);
  for (const comp of rankedComparisons) {
    if (comp.winner) {
      bestEffectiveProductIds.add(comp.winner.id);
    }
  }

  const seriesByProduct = new Map<string, Map<string, number>>();
  for (const snap of recentSnapshots) {
    const dateKey = snap.checkedAt.toISOString().slice(0, 10);
    let dayMap = seriesByProduct.get(snap.productId);
    if (!dayMap) {
      dayMap = new Map<string, number>();
      seriesByProduct.set(snap.productId, dayMap);
    }
    dayMap.set(dateKey, snap.priceCents);
  }

  const items: DashboardMonitorItem[] = monitors.map((m) => {
    const intelligence = readMaterializedIntelligence(m.product);
    const bestCoupon = !m.product.isFakePromo
      ? findBestCouponForOffer(
          {
            marketplace: m.product.marketplace,
            category: m.product.category,
            currentPriceCents: m.product.currentPriceCents,
            inStock: m.product.inStock,
          },
          activeCoupons
        )
      : null;

    const effectivePriceCents = bestCoupon
      ? bestCoupon.netPriceCents
      : m.product.currentPriceCents;

    const { affiliateUrl } = rewriteToAffiliateUrl(m.product.canonicalUrl);
    const dayMap = seriesByProduct.get(m.product.id);
    const historyPoints = dayMap
      ? Array.from(dayMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([dateKey, priceCents]) => ({ dateKey, priceCents }))
      : [
          {
            dateKey: new Date().toISOString().slice(0, 10),
            priceCents: m.product.currentPriceCents,
          },
        ];

    const buySignal = computeBuySignal({
      currentPriceCents: m.product.currentPriceCents,
      effectivePriceCents,
      allTimeLowCents: intelligence.allTimeLowCents,
      average30dCents: intelligence.averagePriceCents,
      isAtAllTimeLow: intelligence.isAtAllTimeLow,
      isFakePromo: intelligence.fakePromo.isFakePromo,
      inStock: m.product.inStock,
      couponDiscountCents: bestCoupon?.discountCents ?? 0,
    });

    return {
      id: m.id,
      initialPriceCents: m.initialPriceCents,
      targetPriceCents: m.targetPriceCents,
      minDropPercent: m.minDropPercent,
      notifyOnRestock: m.notifyOnRestock,
      alertChannel: m.alertChannel,
      digestFrequency: m.digestFrequency,
      digestChannel: m.digestChannel,
      cooldownHours: m.cooldownHours,
      isActive: m.isActive,
      affiliateUrl,
      effectivePriceCents,
      isBestEffectiveDeal:
        bestEffectiveProductIds.has(m.product.id) &&
        !intelligence.fakePromo.isFakePromo &&
        m.product.inStock,
      bestCoupon: bestCoupon
        ? {
            code: bestCoupon.code,
            discountCents: bestCoupon.discountCents,
            discountLabel: bestCoupon.discountLabel,
          }
        : null,
      historyPoints,
      buySignal,
      product: {
        id: m.product.id,
        marketplace: m.product.marketplace,
        externalId: m.product.externalId,
        title: m.product.title,
        imageUrl: m.product.imageUrl,
        customIcon: m.product.customIcon,
        currentPriceCents: m.product.currentPriceCents,
        originalPriceCents: m.product.originalPriceCents,
        inStock: m.product.inStock,
        sellerName: m.product.sellerName,
        priceSource: m.product.priceSource,
        clickCount: m.product.clickCount,
      },
      intelligence,
    };
  });

  // Garante um destaque de Melhor Preço Efetivo se houver produtos válidos
  if (!items.some((i) => i.isBestEffectiveDeal) && items.length > 0) {
    const candidate = items
      .filter((i) => i.product.inStock && !i.intelligence.fakePromo.isFakePromo)
      .sort(
        (a, b) =>
          (b.intelligence.discountVsAveragePercent ?? 0) -
          (a.intelligence.discountVsAveragePercent ?? 0)
      )[0];
    if (candidate) {
      candidate.isBestEffectiveDeal = true;
    }
  }

  // Produtos em promoção neste momento (queda real, mínima histórica ou cupom ativo, sem falsas)
  const onSaleProducts = items
    .filter(
      (i) =>
        i.product.inStock &&
        !i.intelligence.fakePromo.isFakePromo &&
        (i.intelligence.isAtAllTimeLow ||
          Boolean(i.bestCoupon) ||
          (i.intelligence.change30dPercent ?? 0) <= -5)
    )
    .map((i) => ({
      id: i.product.id,
      shortTitle: i.product.title.split(" ").slice(0, 3).join(" "),
    }));

  const chartSeries: ProductSeriesDTO[] = items
    .map((item) => ({
      productId: item.product.id,
      title: item.product.title,
      marketplace: item.product.marketplace,
      imageUrl: item.product.imageUrl,
      customIcon: item.product.customIcon,
      currentPriceCents: item.product.currentPriceCents,
      points: item.historyPoints,
    }))
    .sort((a, b) => b.points.length - a.points.length);

  return (
    <DashboardClient
      monitors={items}
      chartSeries={chartSeries}
      initialSavedChartIds={savedChartIds}
      kpis={{
        monitoredCount: items.length,
        realizedSavingsCents,
        discountedClicksCount,
        activeCouponsCount: activeCoupons.length,
        onSaleCount: onSaleProducts.length,
        onSaleNames: onSaleProducts.slice(0, 3).map((p) => p.shortTitle),
      }}
      isAdmin={user.role === "ADMIN"}
    />
  );
}
