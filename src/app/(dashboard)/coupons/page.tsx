import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/guards";
import { getEnvConfig } from "@/lib/env";
import { calculateCouponDiscount } from "@/lib/intelligence/best-deal";
import {
  CouponsClient,
  type CouponHubItem,
} from "@/components/coupons/coupons-client";

export const dynamic = "force-dynamic";

function fallbackAffiliateLanding(marketplace: string): string {
  const aff = getEnvConfig().affiliates;
  if (marketplace === "AMAZON") {
    return `https://www.amazon.com.br/gp/goldbox?tag=${encodeURIComponent(aff.amazonTag)}`;
  }
  if (marketplace === "MERCADO_LIVRE") {
    return `https://www.mercadolivre.com.br/cupons?matt_tool=${encodeURIComponent(aff.mercadoLivreMattTool)}&matt_word=${encodeURIComponent(aff.mercadoLivreMattWord)}`;
  }
  return `https://shopee.com.br/m/cupom-de-desconto?af_siteid=0&pid=affiliates&c=${encodeURIComponent(aff.shopeeAffiliateId)}&sub_id=${encodeURIComponent(aff.shopeeSubId)}`;
}

export default async function CouponsPage() {
  const user = await requirePageUser();

  const [coupons, userMonitors] = await Promise.all([
    prisma.coupon.findMany({
      where: { isActive: true },
      orderBy: [{ isVerified: "desc" }, { createdAt: "desc" }],
    }),
    prisma.priceMonitor.findMany({
      where: { userId: user.id, isActive: true },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            marketplace: true,
            category: true,
            currentPriceCents: true,
            inStock: true,
          },
        },
      },
    }),
  ]);

  const now = new Date();

  const serialized: CouponHubItem[] = coupons.map((c) => {
    const resolvedAffiliateUrl =
      c.affiliateLandingUrl || fallbackAffiliateLanding(c.marketplace);

    // Verifica em quais produtos monitorados pelo usuário este cupom é elegível
    const matchingProducts: Array<{ id: string; title: string; discountCents: number }> = [];
    for (const m of userMonitors) {
      const p = m.product;
      if (!p.inStock || p.marketplace !== c.marketplace) continue;
      const evalRes = calculateCouponDiscount(
        p.currentPriceCents,
        {
          id: c.id,
          marketplace: c.marketplace,
          code: c.code,
          title: c.title,
          category: c.category,
          discountType: c.discountType,
          discountValue: c.discountValue,
          minOrderCents: c.minOrderCents,
          maxDiscountCents: c.maxDiscountCents,
          affiliateLandingUrl: resolvedAffiliateUrl,
          expiresAt: c.expiresAt,
          isVerified: c.isVerified,
          isActive: true,
          workedCount: c.workedCount,
          failedCount: c.failedCount,
        },
        p.category,
        now
      );
      if (evalRes.eligible && evalRes.discountCents > 0) {
        matchingProducts.push({
          id: p.id,
          title: p.title,
          discountCents: evalRes.discountCents,
        });
      }
    }

    return {
      id: c.id,
      marketplace: c.marketplace,
      code: c.code,
      title: c.title,
      description: c.description,
      category: c.category,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderCents: c.minOrderCents,
      maxDiscountCents: c.maxDiscountCents,
      resolvedAffiliateUrl,
      expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
      isVerified: c.isVerified,
      matchingProducts,
    };
  });

  return (
    <CouponsClient
      initialCoupons={serialized}
      isAdmin={user.role === "ADMIN"}
    />
  );
}
