import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import {
  rankCanonicalProductOffers,
  type CanonicalComparisonResult,
} from "@/lib/intelligence/best-deal";
import { CompareClient } from "@/components/compare/compare-client";

export const dynamic = "force-dynamic";

export interface DashboardCompareItem extends CanonicalComparisonResult {
  customIcon: string | null;
  primaryProductId: string;
}

function parseSavedIds(raw: string | null | undefined): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return null;
  }
}

export default async function ComparePage() {
  const user = await requirePageUser();

  const [userPref, monitors, activeCoupons] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { compareSelectedIdsJson: true },
    }),
    prisma.priceMonitor.findMany({
      where: { userId: user.id },
      include: {
        product: {
          include: {
            canonicalProduct: {
              include: { listings: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.coupon.findMany({
      where: { isActive: true },
    }),
  ]);

  const now = new Date();
  const seenKeys = new Set<string>();
  const comparisons: DashboardCompareItem[] = [];

  for (const monitor of monitors) {
    const prod = monitor.product;
    if (prod.canonicalProduct && prod.canonicalProduct.listings.length > 0) {
      const key = `canonical:${prod.canonicalProduct.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const ranked = rankCanonicalProductOffers(
        prod.canonicalProduct,
        prod.canonicalProduct.listings,
        activeCoupons,
        now,
        { ignoreFakePromoPenalty: true }
      );
      comparisons.push({
        ...ranked,
        customIcon: prod.customIcon ?? null,
        primaryProductId: ranked.winner?.id ?? prod.id,
      });
    } else {
      const key = `product:${prod.id}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const ranked = rankCanonicalProductOffers(
        {
          id: prod.id,
          slug: prod.id,
          name: prod.title,
          brand: null,
          category: prod.category,
          imageUrl: prod.imageUrl,
        },
        [prod],
        activeCoupons,
        now,
        { ignoreFakePromoPenalty: true }
      );
      comparisons.push({
        ...ranked,
        customIcon: prod.customIcon ?? null,
        primaryProductId: prod.id,
      });
    }
  }

  const validIdSet = new Set(comparisons.map((c) => c.canonicalId));
  const savedIds = parseSavedIds(userPref?.compareSelectedIdsJson);

  // Restaura exatamente a seleção salva na conta (ou inicia com até 3 na primeira visita)
  const initialSelectedIds =
    savedIds !== null
      ? savedIds.filter((id) => validIdSet.has(id))
      : comparisons.slice(0, 3).map((c) => c.canonicalId);

  return (
    <CompareClient
      comparisons={comparisons}
      initialSelectedIds={initialSelectedIds}
    />
  );
}
