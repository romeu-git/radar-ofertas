import { rewriteToAffiliateUrl } from "@/lib/affiliates/rewriter";

export interface CouponCandidate {
  id: string;
  marketplace: string;
  code: string;
  title: string;
  category: string;
  discountType: string; // "PERCENT" | "FIXED"
  discountValue: number;
  minOrderCents: number;
  maxDiscountCents: number | null;
  affiliateLandingUrl: string | null;
  expiresAt: Date | string | null;
  isVerified: boolean;
  isActive: boolean;
  workedCount: number;
  failedCount: number;
}

export interface MarketplaceListingInput {
  id: string;
  marketplace: string;
  externalId: string;
  canonicalUrl: string;
  title: string;
  category: string;
  imageUrl: string | null;
  currentPriceCents: number;
  originalPriceCents: number | null;
  inStock: boolean;
  sellerName: string | null;
  priceSource: string;
  isAtAllTimeLow: boolean;
  isFakePromo: boolean;
  fakePromoReason: string | null;
  avg30dCents: number | null;
  change30dPercent: number | null;
}

export interface EvaluatedCouponApplication {
  couponId: string;
  code: string;
  title: string;
  discountCents: number;
  netPriceCents: number;
  discountLabel: string;
  isVerified: boolean;
  successRatePercent: number | null;
}

export interface EvaluatedMarketplaceOffer extends MarketplaceListingInput {
  affiliateUrl: string;
  bestCoupon: EvaluatedCouponApplication | null;
  effectivePriceCents: number;
  isBestDeal: boolean;
}

export interface CanonicalComparisonResult {
  canonicalId: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string;
  imageUrl: string | null;
  offers: EvaluatedMarketplaceOffer[];
  winner: EvaluatedMarketplaceOffer | null;
  savingsVsHighestCents: number;
  savingsVsRunnerUpCents: number;
}

export function computeCouponSuccessRate(
  workedCount: number,
  failedCount: number
): number | null {
  const total = workedCount + failedCount;
  if (total === 0) return null;
  return Math.round((workedCount / total) * 100);
}

export function calculateCouponDiscount(
  priceCents: number,
  coupon: CouponCandidate,
  offerCategory: string = "GERAL",
  now: Date = new Date()
): { eligible: boolean; discountCents: number; netPriceCents: number } {
  if (!coupon.isActive || priceCents <= 0) {
    return { eligible: false, discountCents: 0, netPriceCents: priceCents };
  }

  if (coupon.expiresAt) {
    const exp =
      typeof coupon.expiresAt === "string"
        ? new Date(coupon.expiresAt)
        : coupon.expiresAt;
    if (exp.getTime() <= now.getTime()) {
      return { eligible: false, discountCents: 0, netPriceCents: priceCents };
    }
  }

  if (
    coupon.category !== "GERAL" &&
    offerCategory !== "GERAL" &&
    coupon.category.toUpperCase() !== offerCategory.toUpperCase()
  ) {
    return { eligible: false, discountCents: 0, netPriceCents: priceCents };
  }

  if (priceCents < coupon.minOrderCents) {
    return { eligible: false, discountCents: 0, netPriceCents: priceCents };
  }

  let discountCents = 0;
  if (coupon.discountType === "PERCENT") {
    discountCents = Math.round((priceCents * coupon.discountValue) / 100);
  } else {
    discountCents = coupon.discountValue;
  }

  if (coupon.maxDiscountCents !== null && coupon.maxDiscountCents > 0) {
    discountCents = Math.min(discountCents, coupon.maxDiscountCents);
  }

  // Nunca zerar ou negativar um produto
  discountCents = Math.min(discountCents, Math.max(0, priceCents - 100));

  if (discountCents <= 0) {
    return { eligible: false, discountCents: 0, netPriceCents: priceCents };
  }

  return {
    eligible: true,
    discountCents,
    netPriceCents: priceCents - discountCents,
  };
}

export function findBestCouponForOffer(
  offer: {
    marketplace: string;
    category?: string;
    currentPriceCents: number;
    inStock: boolean;
  },
  coupons: CouponCandidate[],
  now: Date = new Date()
): EvaluatedCouponApplication | null {
  if (!offer.inStock) return null;

  let best: EvaluatedCouponApplication | null = null;

  for (const coupon of coupons) {
    if (coupon.marketplace !== offer.marketplace) continue;

    const evalRes = calculateCouponDiscount(
      offer.currentPriceCents,
      coupon,
      offer.category ?? "GERAL",
      now
    );

    if (!evalRes.eligible) continue;

    if (!best || evalRes.discountCents > best.discountCents) {
      const discountLabel =
        coupon.discountType === "PERCENT"
          ? `${coupon.discountValue}% OFF`
          : `R$ ${(coupon.discountValue / 100).toFixed(0)} OFF`;

      best = {
        couponId: coupon.id,
        code: coupon.code,
        title: coupon.title,
        discountCents: evalRes.discountCents,
        netPriceCents: evalRes.netPriceCents,
        discountLabel,
        isVerified: coupon.isVerified,
        successRatePercent: computeCouponSuccessRate(
          coupon.workedCount,
          coupon.failedCount
        ),
      };
    }
  }

  return best;
}

/**
 * Ranqueia ofertas do mesmo produto entre Mercado Livre, Amazon Brasil e Shopee,
 * aplicando o melhor cupom elegível para cada loja e destacando o verdadeiro "Melhor Preço Efetivo".
 */
export function rankCanonicalProductOffers(
  canonical: {
    id: string;
    slug: string;
    name: string;
    brand: string | null;
    category: string;
    imageUrl: string | null;
  },
  listings: MarketplaceListingInput[],
  coupons: CouponCandidate[],
  now: Date = new Date(),
  options?: { ignoreFakePromoPenalty?: boolean }
): CanonicalComparisonResult {
  const ignoreFake = options?.ignoreFakePromoPenalty ?? false;

  const evaluated: EvaluatedMarketplaceOffer[] = listings.map((listing) => {
    const bestCoupon = findBestCouponForOffer(listing, coupons, now);
    const effectivePriceCents = bestCoupon
      ? bestCoupon.netPriceCents
      : listing.currentPriceCents;
    const { affiliateUrl } = rewriteToAffiliateUrl(listing.canonicalUrl);

    return {
      ...listing,
      affiliateUrl,
      bestCoupon,
      effectivePriceCents,
      isBestDeal: false,
    };
  });

  // Ordenação: em estoque primeiro, menor preço efetivo primeiro (mais caro fica por último)
  evaluated.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    if (!ignoreFake && a.isFakePromo !== b.isFakePromo) {
      return a.isFakePromo ? 1 : -1;
    }
    return a.effectivePriceCents - b.effectivePriceCents;
  });

  const validWinners = ignoreFake
    ? evaluated.filter((o) => o.inStock)
    : evaluated.filter((o) => o.inStock && !o.isFakePromo);
  const winner = validWinners[0] ?? null;

  if (winner) {
    winner.isBestDeal = true;
  }

  const inStockPrices = evaluated
    .filter((o) => o.inStock)
    .map((o) => o.effectivePriceCents);

  const highestPrice =
    inStockPrices.length > 0 ? Math.max(...inStockPrices) : 0;
  const runnerUp = validWinners[1] ?? evaluated.find((o) => o.id !== winner?.id && o.inStock) ?? null;

  const savingsVsHighestCents =
    winner && highestPrice > winner.effectivePriceCents
      ? highestPrice - winner.effectivePriceCents
      : 0;
  const savingsVsRunnerUpCents =
    winner && runnerUp && runnerUp.effectivePriceCents > winner.effectivePriceCents
      ? runnerUp.effectivePriceCents - winner.effectivePriceCents
      : 0;

  return {
    canonicalId: canonical.id,
    slug: canonical.slug,
    name: canonical.name,
    brand: canonical.brand,
    category: canonical.category,
    imageUrl: canonical.imageUrl ?? winner?.imageUrl ?? null,
    offers: evaluated,
    winner,
    savingsVsHighestCents,
    savingsVsRunnerUpCents,
  };
}
